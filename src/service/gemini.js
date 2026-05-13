const fs = require("fs");
const mime = require("mime-types");
const axios = require("axios");

const {
    ai
} = require("../config/gemini");

async function analyzeAudioWithGeminiProxy(audioPath) {
    const proxyUrl = process.env.GEMINI_PROXY_URL;
    const proxyToken = process.env.GEMINI_PROXY_TOKEN;

    if (!proxyUrl) {
        throw new Error("GEMINI_PROXY_URL manquante");
    }

    if (!proxyToken) {
        throw new Error("GEMINI_PROXY_TOKEN manquant");
    }

    if (!audioPath || !fs.existsSync(audioPath)) {
        throw new Error("Fichier audio introuvable");
    }

    const mimeType = mime.lookup(audioPath) || "audio/mpeg";
    const audioBase64 = fs.readFileSync(audioPath).toString("base64");

    const prompt =
        typeof buildRecipePromptUltraFast === "function" ?
        buildRecipePromptUltraFast() :
        buildRecipePrompt();

    const response = await axios.post(
        proxyUrl, {
            prompt,
            audioBase64,
            mimeType,
            responseSchema: recipeResponseSchema,
        }, {
            headers: {
                Authorization: `Bearer ${proxyToken}`,
                "Content-Type": "application/json",
            },
            timeout: 60000,
            maxBodyLength: Infinity,
        }
    );

    if (!response.data?.success) {
        throw new Error(response.data?.error || "Erreur proxy Gemini");
    }

    const result = response.data.data;

    result.meta = {
        ...(result.meta || {}),
        provider: "cloudflare-worker-gemini",
        model: response.data.model || "gemini-2.5-flash-lite",
    };

    return result;
}

const recipeResponseSchema = {
    type: "object",
    properties: {
        success: {
            type: "boolean"
        },
        recipe_detected: {
            type: "boolean"
        },
        audio_understood: {
            type: "boolean"
        },
        language_detected: {
            type: "string"
        },

        recipe: {
            type: "object",
            properties: {
                title: {
                    type: "string",
                    nullable: true
                },
                short_description: {
                    type: "string",
                    nullable: true
                },

                base_servings: {
                    type: "number",
                    nullable: true
                },

                difficulty: {
                    type: "string",
                    nullable: true
                },

                prep_time_minutes: {
                    type: "number",
                    nullable: true
                },
                cook_time_minutes: {
                    type: "number",
                    nullable: true
                },
                total_time_minutes: {
                    type: "number",
                    nullable: true
                },

                estimated_total_price_eur: {
                    type: "number",
                    nullable: true
                },
                price_per_serving_eur: {
                    type: "number",
                    nullable: true
                },

                ingredients: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            name: {
                                type: "string"
                            },
                            quantity: {
                                type: "number",
                                nullable: true
                            },
                            unit: {
                                type: "string",
                                nullable: true
                            },
                            display_quantity: {
                                type: "string",
                                nullable: true
                            },
                            optional: {
                                type: "boolean"
                            },
                            scalable: {
                                type: "boolean"
                            },
                            estimated_price_eur: {
                                type: "number",
                                nullable: true
                            },
                            price_note: {
                                type: "string",
                                nullable: true
                            },
                            note: {
                                type: "string",
                                nullable: true
                            },
                        },
                        required: [
                            "name",
                            "quantity",
                            "unit",
                            "display_quantity",
                            "optional",
                            "scalable",
                            "estimated_price_eur",
                            "price_note",
                            "note",
                        ],
                    },
                },

                steps: {
                    type: "array",
                    items: {
                        type: "object",
                        properties: {
                            order: {
                                type: "number"
                            },
                            instruction: {
                                type: "string"
                            },
                        },
                        required: ["order", "instruction"],
                    },
                },

                tools: {
                    type: "array",
                    items: {
                        type: "string"
                    },
                },

                tips: {
                    type: "array",
                    items: {
                        type: "string"
                    },
                },

                tags: {
                    type: "array",
                    items: {
                        type: "string"
                    },
                },

                possible_allergens: {
                    type: "array",
                    items: {
                        type: "string"
                    },
                },
            },

            required: [
                "title",
                "short_description",
                "base_servings",
                "difficulty",
                "prep_time_minutes",
                "cook_time_minutes",
                "total_time_minutes",
                "estimated_total_price_eur",
                "price_per_serving_eur",
                "ingredients",
                "steps",
                "tools",
                "tips",
                "tags",
                "possible_allergens",
            ],
        },

        fallback: {
            type: "object",
            properties: {
                used: {
                    type: "boolean"
                },
                reason: {
                    type: "string",
                    nullable: true
                },
                message: {
                    type: "string",
                    nullable: true
                },
            },
            required: ["used", "reason", "message"],
        },

        confidence: {
            type: "number"
        },

        notes: {
            type: "array",
            items: {
                type: "string"
            },
        },
    },

    required: [
        "success",
        "recipe_detected",
        "audio_understood",
        "language_detected",
        "recipe",
        "fallback",
        "confidence",
        "notes",
    ],
};

function buildRecipePrompt() {
    return `
Tu extrais une recette depuis l'audio d'une vidéo courte.

Réponds uniquement en JSON valide, sans markdown, en français.

IMPORTANT :
- Maximum 8 ingrédients.
- Maximum 6 étapes.
- Maximum 3 conseils.
- Maximum 5 tags.
- Les phrases doivent être courtes.
- Ne détaille pas les notes.
- Ne répète pas deux fois le même ingrédient.
- Si une sauce contient plusieurs petits ingrédients, tu peux les regrouper sous "sauce maison".
- Retourne un JSON compact.

Format JSON attendu :
{
  "success": true,
  "recipe_detected": true,
  "audio_understood": true,
  "language_detected": "fr",
  "recipe": {
    "title": "Nom de la recette",
    "short_description": "Description courte de la recette.",
    "base_servings": 2,
    "difficulty": "facile",
    "prep_time_minutes": 10,
    "cook_time_minutes": 15,
    "total_time_minutes": 25,
    "estimated_total_price_eur": 5.8,
    "price_per_serving_eur": 2.9,
    "ingredients": [
      {
        "name": "pâtes",
        "quantity": 200,
        "unit": "g",
        "display_quantity": "200 g",
        "optional": false,
        "scalable": true,
        "estimated_price_eur": 0.45,
        "price_note": "Prix moyen estimé en supermarché en France",
        "note": null
      },
      {
        "name": "sel",
        "quantity": null,
        "unit": null,
        "display_quantity": "selon goût",
        "optional": false,
        "scalable": false,
        "estimated_price_eur": 0.01,
        "price_note": "Très petite quantité utilisée",
        "note": "À ajuster selon le goût"
      }
    ],
    "steps": [
      {
        "order": 1,
        "instruction": "Faire cuire les pâtes."
      }
    ],
    "tools": ["poêle", "casserole"],
    "tips": ["Ajouter un peu d'eau de cuisson pour lier la sauce."],
    "tags": ["rapide", "facile"],
    "possible_allergens": ["gluten", "lait"]
  },
  "fallback": {
    "used": false,
    "reason": null,
    "message": null
  },
  "confidence": 0.85,
  "notes": [
    "Certaines quantités ont été estimées à partir du contexte audio."
  ]
}

Cas si aucune recette claire n'est détectée :
{
  "success": true,
  "recipe_detected": false,
  "audio_understood": true,
  "language_detected": "unknown",
  "recipe": {
    "title": null,
    "short_description": null,
    "base_servings": null,
    "difficulty": null,
    "prep_time_minutes": null,
    "cook_time_minutes": null,
    "total_time_minutes": null,
    "estimated_total_price_eur": null,
    "price_per_serving_eur": null,
    "ingredients": [],
    "steps": [],
    "tools": [],
    "tips": [],
    "tags": [],
    "possible_allergens": []
  },
  "fallback": {
    "used": true,
    "reason": "no_recipe_detected",
    "message": "Aucune recette claire n'a été détectée dans l'audio."
  },
  "confidence": 0,
  "notes": []
}
`;
}


async function analyzeAudioWithGemini(audioPath) {
    try {
        return await analyzeAudioWithGeminiProxy(audioPath);
    } catch (error) {
        console.error("Erreur analyse audio proxy Gemini :", error);

        return {
            success: false,
            recipe_detected: false,
            audio_understood: false,
            language_detected: "unknown",
            recipe: {
                title: null,
                short_description: null,
                base_servings: null,
                difficulty: null,
                prep_time_minutes: null,
                cook_time_minutes: null,
                total_time_minutes: null,
                estimated_total_price_eur: null,
                price_per_serving_eur: null,
                ingredients: [],
                steps: [],
                tools: [],
                tips: [],
                tags: [],
                possible_allergens: [],
            },
            fallback: {
                used: true,
                reason: "analysis_error",
                message: "Erreur pendant l'analyse audio avec le proxy Gemini.",
            },
            confidence: 0,
            notes: ["Erreur technique avec le proxy Gemini."],
        };
    }
}

module.exports = {
    analyzeAudioWithGemini,
    buildRecipePrompt,
    recipeResponseSchema,
};