// SPDX-License-Identifier: Apache-2.0
"use strict";

module.exports = {
  ...require("./sources"),
  ...require("./feed"),
  ...require("./fetch"),
  ...require("./classify"),
  ...require("./digest"),
  ...require("./render"),
  taxonomy: require("./taxonomy"),
  rules: require("./classifiers/rules"),
};
