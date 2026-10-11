# Operating-Systems Concepts in React-Comps

Most OS ideas show up in a web backend under different names. This doc maps each syllabus topic to a real line in this project. Each section has three parts: **Concept** (the OS idea in plain words), **Here** (where it appears, with `file:line`), and **If ignored** (what breaks).

Quick map:

| # | OS topic | Where in React-Comps |
|---|---|---|
| 1 | Processes, threads, process creation | Node event loop, Vercel function instances, cold starts, `execSync` |
| 2 | CPU scheduling, starvation | Event-loop phases, blocking `execSync`, no rate limiting |
| 3 | Synchronization, critical sections | Credit deduction, payment verification, `connectDB` single-flight |
| 4 | Deadlock | DB pool, awaits, Coffman conditions |
| 5 | Memory management, caching | `connPromise`, Firebase `certsCache`, serverless memory limits |
| 6 | File systems | Read-only `/var/task`, `publishComponent` file writes |
| 7 | I/O and IPC | Non-blocking sockets, MongoDB pool, `child_process` |
| 8 | Protection and security | `isAuth` / `isAdmin`, least privilege, env-var secrets, preview sandboxing |
| 9 | Virtualization | Firecracker microVMs, multi-tenancy |

---

## 1. Processes, threads and process creation

**Concept.** A *process* is a running program with its own address space. A *thread* is a unit of execution inside a process, and threads share that memory. Creating a process (fork/exec, loading code, setting up memory) is expensive. Creating a thread is cheaper.

**Here.**
- **One Node process, one JS thread.** All Express handlers, such as `generateComponent` (`server/controllers/component.controller.js:11`), run on Node's single JavaScript thread. When a handler hits `await` (a DB query or an HTTP call to OpenRouter), the thread is free to serve other work. Node's **event loop** decides what runs next.
- **libuv thread pool.** Some work is moved off the main thread to libuv's worker pool (4 threads by default): file-system calls, DNS `lookup`, and some `crypto` functions. Examples here: the `fs.*Sync` calls in `publishComponent` (`component.controller.js:259-287`) *do not* use the pool. They are synchronous, so they block the main thread. By contrast, a plain hostname lookup (`dns.lookup`, used when opening sockets to the Atlas hosts after `mongoose.connect` at `configs/connectDB.js:9`) does run on the pool. Network sockets do **not** use the pool. They rely on OS readiness notification (epoll on Linux, IOCP on Windows).
- **Serverless instance = short-lived process.** On Vercel, `server/index.js` is not a server you start. It is a module that exports `app` (`index.js:54`), and `app.listen` is skipped (`:47-52`). Vercel starts an instance (a Node process inside an isolated sandbox) when traffic arrives, reuses it while it stays *warm*, and kills it when idle.
- **Cold start = process creation cost.** A cold start means: boot the sandbox, start Node, `import` Express, Mongoose, axios and Razorpay, then run top-level code such as `new Razorpay(...)` (`utils/razorpay.js:5-8`). The first DB request also pays the TCP + TLS + auth handshake to Atlas (`connectDB.js:9`). In a live probe on 2026-10-11, a warm `GET /` answered in about 0.5 s. A proxied `/api/user/currentuser` took about 11.8 s once and timed out at 20 s once. That is the cost of process creation plus connection setup, made worse by the function running in US-East (`iad1`).
- **Explicit process creation.** `execSync("npm run build")`, `npm version` and `npm publish` (`component.controller.js:294-315`) each run fork/exec of a shell and a child `npm` process.

**If ignored.** Treating the function like a long-lived server breaks things. In-memory state does not survive between instances, top-level work is paid again on every cold start, and background timers may never fire after the response is sent.

---

## 2. CPU scheduling analogies and starvation

**Concept.** The scheduler decides which ready task gets the CPU. *Preemptive* schedulers can interrupt a task. *Cooperative* ones wait for it to yield. *Starvation* is when some task never gets a turn. *Fairness* means bounding how much one party can take.

**Here.**
- **The event loop is a cooperative scheduler.** Its phases are timers, pending callbacks, poll (I/O), check (`setImmediate`) and close. Between phases it drains the microtask queue (promise continuations). A callback runs until it returns or hits `await`. **Nothing preempts it.** Every `await` in the controllers is a voluntary yield, much like a process calling `yield()`.
- **Blocking call = a process that never yields.** `execSync` (`component.controller.js:294`, `:303`, `:312`) blocks the only JS thread until `npm run build`, `npm version` and `npm publish` all finish, which can take tens of seconds. During that time, *every other request on that instance* is frozen, including health checks. The synchronous `fs.writeFileSync` / `fs.rmSync` (`:264`, `:287`) have the same effect on a smaller scale.
- **CPU-bound work inside the handler.** `JSON.parse` of the AI output (`:135`) is synchronous but small. `max_tokens: 2000` (`utils/openRouter.js:15`) bounds its size.
- **Fairness and rate limiting.** There is no rate limiter in `server/index.js`. One user can fire many `/generate` requests. Credits cap it at 3 for a new user, but admins skip the credit check entirely (`component.controller.js:30`). The prompt length is also unbounded (`:14-20`), and the black-box report sent a 20 000-character prompt. A greedy client can hog OpenRouter quota and function time. That is starvation of other users, and a token-bucket rate limiter is the "fair-share scheduler" fix.

**If ignored.** Long synchronous work raises latency for every request (head-of-line blocking). Without per-user quotas, one tenant can exhaust shared resources.

---

## 3. Process synchronization: race conditions and critical sections

**Concept.** A *race condition* happens when the result depends on the interleaving of concurrent operations. The code that touches shared state is the *critical section*. A common bug is **TOCTOU** (time-of-check to time-of-use), where you check a condition and act on it later, but the state changes in between. Fixes use *atomic* primitives such as test-and-set or compare-and-swap (CAS), or *mutual exclusion* (mutex/semaphore).

**Why this happens even in "single-threaded" Node.** Interleaving happens at every `await`. Two requests on the same instance can both run "read" before either runs "write". On Vercel, two requests can also land on **two different instances** (separate processes), and then no in-memory lock can help. The shared state lives in MongoDB, so the DB must be the synchronization point.

### 3a. Credit deduction: read, check, write (`component.controller.js:22-40`)

```js
const user = await User.findById(req.userId)   // READ   (line 22)
if (user.aiCredits < 50) return 400            // CHECK  (line 32)
user.aiCredits -= 50                           // MODIFY in memory (line 38)
await user.save()                              // WRITE  (line 39)
```

A user with 50 credits sends two `/generate` calls at the same moment:

```
Request A                      Request B
read aiCredits = 50
                               read aiCredits = 50
check 50 >= 50  ✓
                               check 50 >= 50  ✓
save aiCredits = 0
                               save aiCredits = 0      ← lost update
→ 2 generations for 50 credits
```

The refund path (`:109-114`) has the same problem. It adds 50 to a possibly stale in-memory copy and saves it, which can overwrite a concurrent change. The white-box suite explicitly tests deduction behaviour (`server/tests/component.controller.test.js`, TC-G4/G5).

**Atomic fix (compare-and-swap in the DB):**

```js
const user = await User.findOneAndUpdate(
  { _id: req.userId, role: "user", aiCredits: { $gte: 50 } },  // the "compare"
  { $inc: { aiCredits: -50 } },                                 // the "swap"
  { new: true })
if (!user) → 400 "Not enough AI credits"
// refund: User.updateOne({_id}, {$inc: {aiCredits: 50}})
```

MongoDB applies a single-document update atomically. The condition and the decrement happen as one indivisible step, which is a hardware CAS lifted to the database. `$inc` alone acts like an atomic *fetch-and-add*.

### 3b. Payment verification: check status, then set paid (`payment.controller.js:63-84`)

```js
const payment = await Payment.findOne({razorpayOrderId, userId})   // line 63
if (payment.status === "paid") return "Already processed"          // CHECK (line 72)
payment.status = "paid"; await payment.save()                      // ACT   (lines 77-79)
await User.findByIdAndUpdate(..., { $inc: { aiCredits } })         // line 82
```

If the same signed payload is replayed twice in parallel (a double-click, a retry, or an attacker), both requests can see `created`, and the user gets credited twice. The unit suite records this as a known bug: `server/tests/payment.controller.test.js:192-206` (TC-V10, marked `todo`). The credit `$inc` itself is atomic (line 83). The bug is the **non-atomic status transition** before it.

**Atomic fix (test-and-set on the status field):**

```js
const payment = await Payment.findOneAndUpdate(
  { razorpayOrderId, userId: req.userId, status: "created" },   // test
  { status: "paid", razorpayPaymentId },                         // set
  { new: true })
if (!payment) → "Already processed" (or 404)
await User.updateOne({ _id: payment.userId }, { $inc: { aiCredits: payment.aiCredits } })
```

Only one request can flip `created` to `paid`. That is exactly test-and-set: the winner enters the critical section and everyone else sees the flag already set. A unique index on `razorpayOrderId` adds a second guard. For full all-or-nothing behaviour across the two documents, use a MongoDB **transaction**, the database's version of holding two locks and committing together.

### 3c. A correct pattern already in the code: single-flight init (`configs/connectDB.js:4-18`)

`connPromise` is set *synchronously* before the first `await` (line 9). Concurrent requests on a cold instance therefore all await the **same** promise instead of each opening a connection. This is like `pthread_once` or a double-checked init guarded by a flag. Resetting it to `null` on failure (line 12) lets the next caller retry.

By contrast, `getCerts()` in `configs/verifyFirebaseToken.js:9-15` has no such guard. Concurrent cache misses each fetch Google's certs. That is a harmless "thundering herd" here, but it shows the difference.

### 3d. Client-side: sleeping instead of waiting on a condition

`ComponentGenerator.jsx:57-68` and `AdminDashboard.jsx:347-358` wait a fixed **600 ms** and then redirect if `userData` is still empty. The real auth check (`App.jsx:28-44`) may take longer, for example on a cold start. A logged-in user can then be kicked to `/`. This is the classic mistake of using `sleep()` for synchronization instead of a **condition variable**. The fix is to share `authChecked` (it already exists at `App.jsx:25`) through Redux and wait on that.

**Mutex and semaphore analogies.**

| OS primitive | Equivalent here |
|---|---|
| Mutex / test-and-set | `findOneAndUpdate({status:"created"} → "paid")` |
| CAS | `findOneAndUpdate({aiCredits:{$gte:50}}, {$inc:-50})` |
| Fetch-and-add | `$inc` (`payment.controller.js:83`) |
| Counting semaphore | `aiCredits` itself (each generation is a `P()` of 50, each refund a `V()`), and the Mongo connection pool size |
| `pthread_once` | `connPromise` in `connectDB.js:8-16` |

**If ignored.** Users get free generations and double credits, and the money accounting drifts. These bugs pass every sequential test and only show up under concurrency.

---

## 4. Deadlock

**Concept.** Deadlock means a set of tasks each wait for a resource held by another, so none can proceed. All four **Coffman conditions** must hold: mutual exclusion, hold-and-wait, no preemption, and circular wait.

**Can it happen here? Almost certainly not as a classic deadlock.** Here are the four conditions checked against this code:

| Coffman condition | In React-Comps |
|---|---|
| Mutual exclusion | Partly. MongoDB takes short internal document-level locks during a write. A pooled connection is used by one operation at a time. |
| Hold and wait | **No.** The code never holds one DB lock while waiting for another. Each `save()` / `findByIdAndUpdate` is an independent single-document operation. There are no transactions. |
| No preemption | MongoDB *does* preempt: transactions that conflict get aborted with a `WriteConflict` and retried. |
| Circular wait | **No.** There is no ordering of multiple locks to form a cycle. |

Because hold-and-wait and circular wait are absent, deadlock cannot occur.

**Nearby hazards that look like deadlock:**
- **Pool exhaustion and starvation.** The Mongo driver's pool is bounded (`maxPoolSize`, default 100). If a future change held a connection while awaiting a slow call (say, a transaction open across the OpenRouter request), requests could queue for connections until timeouts. That is starvation, not a cycle. The current code keeps OpenRouter calls outside any DB operation (`component.controller.js:118`), which is correct.
- **Awaiting a promise that never settles.** `askAI` has no axios `timeout` (`utils/openRouter.js:9-25`). A hung upstream keeps the request "waiting forever" until the platform kills the function. That is indefinite blocking, not deadlock.
- **Mongoose buffering.** If the DB is down, Mongoose buffers queries and they eventually time out. The report captured `buffering timed out` leaking in an error (`tests/blackbox-security.md`, LV4).
- **A future transaction fix** for payments (3b) would *introduce* multi-document locking. Always touch documents in a fixed order (Payment, then User) to prevent circular wait.

**If ignored.** Once multi-document transactions are added, an inconsistent lock order can create a real circular wait. Even today, missing timeouts and pool limits produce requests that hang until the platform kills them, which looks like a deadlock to users.

---

## 5. Memory management and caching

**Concept.** OSes cache hot data close to the CPU (TLB, page cache) to avoid slow trips to memory or disk. Every cache needs an *invalidation* policy. Processes also have memory limits, and if a process exceeds them it is killed.

**Here.**
- **Module-level variables survive warm invocations.** Top-level state in an ES module lives in the process's heap. A warm Vercel instance keeps its heap between requests, the same way a page stays resident in the page cache.
  - `connPromise` (`configs/connectDB.js:4`) keeps the open Mongo connection pool. A warm request skips the handshake (`:7` checks `readyState === 1`). A cold instance starts empty, like a cold cache after a reboot.
  - `certsCache` (`configs/verifyFirebaseToken.js:7`) stores Google's public keys with an expiry. `getCerts` returns them while `Date.now() < expiresAt` (`:10`). Otherwise it refetches and honours the HTTP `Cache-Control: max-age` (`:12-13`, default 3600 s). This works like a **TLB**: a small, fast lookup table (`kid` → public key) with **time-based invalidation** taken from the source of truth. The unit tests cover hit, miss and expiry (`server/tests/verifyFirebaseToken.test.js`, TC-F1 to F3).
- **Per-instance, not shared.** Each instance has its own copy. Two instances means two caches, which is fine for read-only data like certs. It would be **wrong** for anything requiring consistency, such as rate-limit counters or locks. Those need a shared store (Redis or the DB).
- **Memory limits.** A serverless instance has a fixed memory size (configurable on Vercel, typically 1 to 2 GB). Unbounded responses grow the heap: `getAllComponents` loads *every* component with full `code` strings (`component.controller.js:351-353`), and `getAllUsers` loads every user (`user.controller.js:19`). Without pagination this eventually exceeds the limit (OOM kill) and slows GC.
- **Client memory.** The browser downloads a single 1.28 MB JS bundle (`assets/index-*.js`, measured live). Every page, including `recharts` for the admin dashboard (`AdminDashboard.jsx:9-12`), is imported eagerly in `App.jsx:6-11`. Code-splitting is the browser equivalent of **demand paging**: load a page of code only when it is first touched.

**If ignored.** You reconnect on every request (slow and exhausts Atlas connections), keep stale keys forever (rotated Google keys break login), or hit OOM kills on big lists.

---

## 6. File systems: persistence vs volatility

**Concept.** A file system gives durable named storage. Some mounts are read-only, and some (like `/tmp`) are volatile and disappear on reboot. *Persistence* means that data outlives the process.

**Here.** `publishComponent` assumes a normal, writable, persistent disk:

| Step | Line | Problem on Vercel |
|---|---|---|
| `libPath = path.join(process.cwd(), "../sai-ui-comps")` | `component.controller.js:241` | The function's code dir is read-only. `sai-ui-comps/` is not even in git (the repo's `git status` lists it as untracked), so it is never deployed. |
| `fs.mkdirSync`, `writeFileSync`, `appendFileSync` | `:259-279` | Writes outside `/tmp` fail with `EROFS` (read-only file system). |
| `fs.rmSync(dist)` | `:285-288` | Same. |
| `execSync("npm run build" / "npm version" / "npm publish")` | `:294-315` | No writable project dir, no npm auth token, and execution time limits apply. |

All of this sits inside a `try/catch` that only logs a warning (`:316-318`), and the handler still marks the component public (`:321-324`). On production, "Published to npm successfully!" (`ComponentGenerator.jsx:144`) is shown even though nothing reached npm. The root `README.md:124-126` documents this limitation.

Even `/tmp` would not help much. It is per-instance, size-limited and wiped when the instance dies, so `npm version patch` there would lose the version bump. **MongoDB is the only persistent store** in this architecture, and it is where state must live.

There is also a security angle. `component.name` goes straight into file paths and into generated JavaScript (`:243-252`, `:269-270`), so a name like `../../x` or `X } from "evil"; //` causes path traversal or code injection on any machine where publishing does run. See future-enhancements F4.

**If ignored.** Features that write to local disk work on a laptop but silently fail in production. Here the UI reports "Published to npm successfully!" while nothing is published, and any state kept on disk disappears with the instance.

---

## 7. I/O and IPC

**Concept.** I/O can be *blocking*, where the thread sleeps until data arrives, or *non-blocking/asynchronous*, where the OS notifies you when it is ready (epoll, kqueue, IOCP). *IPC* is how processes talk to each other: pipes, sockets, shared memory, signals.

**Here.**
- **Network sockets.** Every external dependency is a TCP socket with TLS on top: MongoDB Atlas (`connectDB.js:9`), OpenRouter (`openRouter.js:9`), Razorpay (`payment.controller.js:25`), and Google certs (`verifyFirebaseToken.js:11`). Node registers these sockets with the OS poller, so thousands can wait at once with no thread per connection.
- **Connection pooling.** Mongoose keeps a pool of open sockets to Atlas. Reusing them avoids repeating the TCP + TLS + SCRAM auth handshake. It is like keeping file descriptors open instead of calling `open()` for every read. On serverless, each instance has its own pool, so many concurrent instances can hit Atlas's connection limit. That is why the cached connection (`connectDB.js:4-18`) matters.
- **HTTP between services is IPC over a network.** Browser to edge to function is chained HTTP. The Vercel rewrite (`client/vercel.json:3-6`) acts as a reverse proxy.
- **`child_process`.** `execSync(..., { stdio: "inherit" })` (`component.controller.js:294-315`) creates a child process whose stdin, stdout and stderr *inherit the parent's file descriptors*. That is the fork + exec + dup2 pattern from a shell. The parent communicates through the child's exit code (non-zero means throw). It is a blocking `waitpid`. `spawn` would be the non-blocking version.
- **Timeouts.** Blocking forever on a socket is the I/O version of an unbounded wait. axios has no timeout set in `openRouter.js` or for the cert fetch.

**If ignored.** Synchronous I/O or child processes freeze the event loop for every request. Opening a new DB connection per request exhausts Atlas connection limits. Unbounded waits tie up function time until the platform kills the instance.

---

## 8. Protection and security

**Concept.** OSes separate *authentication* (who you are) from *authorization* (what you may do). Protection rings separate kernel mode from user mode. Access-control lists attach permissions to objects. The *principle of least privilege* says each component gets only the rights it needs.

**Here.**

| OS idea | React-Comps equivalent |
|---|---|
| Login / credential check | Firebase ID token verified with Google's RSA public key, with `aud`, `iss` and `exp` checked and the algorithm pinned to RS256 (`verifyFirebaseToken.js:18-28`) |
| Session / process credentials (uid) | Our own JWT `{userId}` in an `httpOnly`, `sameSite:strict` cookie (`token.js:4`, `auth.controller.js:31-36`). `isAuth` puts it on `req.userId` (`isAuth.js:17`), like a process's uid. |
| Ring 0 vs ring 3 | `role: "admin"` vs `"user"` (`user.model.js:14-18`). `isAdmin` re-reads the role from the DB on every call (`isAdmin.js:5-8`), so a stale token cannot keep admin rights. |
| ACL on an object | Component `owner` + `visibility` (`components.model.js:8-17`). Reads are filtered by role (`component.controller.js:347-349`), and publishing requires owner == caller (`:235-239`). |
| Kernel validates syscall args | Server ignores client-supplied price and credits (`payment.controller.js:7-17`) and forces non-admin saves to `private` (`:203`) |
| Least privilege | Partly: the public JWT holds only `userId`, not the role. Missing: the generated preview code runs with the page's full privileges (below). |
| Environment of a process | Secrets come from `process.env`: `JWT_SECRET`, `MONGODB_URL`, `OPENROUTER_API_KEY`, `RAZORPAY_KEY_SECRET` (`isAuth.js:11`, `connectDB.js:9`, `openRouter.js:20`, `payment.controller.js:55`). Like a Unix process environment, they are inherited by children: `execSync` passes the full env, secrets included, to `npm`. |

**Gaps worth mentioning:**
- `email_verified` is not checked (`auth.controller.js:19-23`). Today only Google sign-in is enabled, so it is low risk, but enabling another Firebase provider could allow account takeover by email.
- The **live preview runs untrusted code in the main page.** `react-live` compiles and executes AI-generated JSX in the same origin as the logged-in app (`LiveComponentPreview.jsx:14-65`), and `Componentspage.jsx:196` renders *public* components to every user. That code can call `/api/*` with the user's cookie. The OS fix is **isolation**: render it in a sandboxed `<iframe sandbox>` on a different origin, which acts as a separate protection domain.
- Client route guards (`AdminDashboard.jsx:354-358`) are UX only, like hiding a menu item. The real check is `isAdmin` on the server, the "kernel".

**If ignored.** Trusting client-sent identity or fields leads to exactly the bugs fixed in commit `1850e4a`: login as anyone by email, user lists open to the public, and client-chosen prices. Running untrusted code without isolation lets it act with the user's privileges.

---

## 9. Virtualization and containers

**Concept.** A virtual machine runs a full guest OS on a hypervisor, which gives strong isolation. A container shares the host kernel and isolates with namespaces and cgroups, which is lighter but weaker. A **microVM** (for example, AWS **Firecracker**) is a minimal VM that boots in about 100 ms. It combines VM-level isolation with near-container speed.

**Here.** Vercel functions run on AWS Lambda-style infrastructure, where each instance is isolated in a Firecracker microVM. That has some consequences for this project:
- **Multi-tenancy.** Many customers' functions share the same physical hosts. The hypervisor keeps one tenant's memory and files away from another's. Inside our app, multi-tenancy is *logical*: every user's data sits in the same collections, and is separated only by `owner` and `userId` filters (`component.controller.js:347-349`, `payment.controller.js:63-66`). One missing filter leaks data. The old `getAllComponents` returned everyone's private components, which was fixed in commit `1850e4a`.
- **Resource limits** (cgroup-like): memory size, max duration and concurrency are per function.
- **Ephemeral, identical instances** behave like stateless VMs cloned from an image (the deployment bundle). That is why state belongs in MongoDB, not in memory or on disk.
- **Edge vs region.** `x-vercel-id: bom1::iad1` shows that the CDN edge (Mumbai) and the compute region (US-East) are different machines, and network distance adds latency to every DB round trip.

**If ignored.** Relying on in-memory or on-disk state breaks as soon as a second instance starts or an instance is recycled. Forgetting that tenant isolation inside the app is the developer's job (owner and userId filters) leaks one user's data to another.
