// Compatibility entry point for existing integrations and tests.
module.exports={...require('./generation-contracts.cjs'),generate:require('./ai.cjs').generate};
