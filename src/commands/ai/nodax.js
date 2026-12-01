'use strict';

// Keep the command loader wired to the single NODAX implementation at the
// repository root. All NODAX behavior belongs in ../../..//nodax.js.
module.exports = require('../../../nodax').command;
