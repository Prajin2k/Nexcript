const express = require("../../backend/node_modules/express");
const path = require("node:path");
const root = path.resolve(__dirname, "../dist");
const app = express();
app.use(express.static(root));
app.use((req, res) => res.sendFile(path.join(root, "app.html")));
app.listen(4173, "127.0.0.1");
