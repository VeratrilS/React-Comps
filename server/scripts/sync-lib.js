// Bridge between the shared database and the local sai-ui-comps library.
// Publishes every public component that isn't on npm yet, in one release.
// Run locally (MongoDB reachable, logged in to npm):  cd server && npm run sync-lib
import "dotenv/config";
import mongoose from "mongoose";
import Component from "../models/components.model.js";
import { isPublishable, publishToLibrary } from "../utils/libraryPublisher.js";

const run = async () => {
  await mongoose.connect(process.env.MONGODB_URL);

  const pending = await Component.find({ visibility: "public", npmPackage: { $in: [null, ""] } });
  const publishable = pending.filter(isPublishable);
  const skipped = pending.filter((c) => !isPublishable(c));

  for (const c of skipped) {
    console.log(`Skipping "${c.name}": invalid name or it doesn't export itself`);
  }

  if (!publishable.length) {
    console.log("sai-ui-comps is up to date. Nothing to publish.");
    return;
  }

  console.log(`Publishing ${publishable.length} component(s): ${publishable.map((c) => c.name).join(", ")}`);
  const version = publishToLibrary(publishable);

  await Component.updateMany(
    { _id: { $in: publishable.map((c) => c._id) } },
    { $set: { npmPackage: "sai-ui-comps" } }
  );
  console.log(`Published sai-ui-comps@${version}`);
};

run()
  .catch((error) => {
    console.error("sync-lib failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
