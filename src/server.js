require("dotenv").config();

const express = require("express");
const cors = require("cors");
const path = require("path");

const { dailyLimitMiddleware } = require("./middleware/dailyLimit");
const { processSocialRecipe } = require("./service/downloader");

const app = express();

app.set("trust proxy", true);

app.use(cors());
app.use(express.json({
    limit: "10mb"
}));

app.use(express.static(path.join(__dirname, "../public")));

app.post("/api/analyze", dailyLimitMiddleware, async (req, res) => {
    try {
        const {
            url
        } = req.body;

        if (!url) {
            return res.status(400).json({
                success: false,
                error: "URL manquante",
            });
        }

        const result = await processSocialRecipe(url);

        return res.json({
            success: true,
            data: result.gemini,
            meta: result.meta || null,
            limit: req.dailyLimit,
        });
    } catch (error) {
        console.error("Erreur /api/analyze :", error);

        return res.status(500).json({
            success: false,
            error: error.message || "Erreur serveur",
        });
    }
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Serveur lancé sur http://localhost:${PORT}`);
});