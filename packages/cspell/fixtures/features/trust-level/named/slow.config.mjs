// Keep the config loading while other calls run.
await new Promise((resolve) => setTimeout(resolve, 200));

export default { import: ['./base.config.mjs'] };
