const $ = (id) => document.getElementById(id);

const els = {
    topNav: $("topNav"),
    urlInput: $("urlInput"),
    analyzeBtn: $("analyzeBtn"),
    buttonText: $("buttonText"),
    buttonLoader: $("buttonLoader"),
    status: $("status"),

    emptyState: $("emptyState"),
    recipeCard: $("recipeCard"),

    recipeImage: $("recipeImage"),
    imageSourceText: $("imageSourceText"),

    recipeTags: $("recipeTags"),
    recipeTitle: $("recipeTitle"),
    recipeDescription: $("recipeDescription"),

    totalTime: $("totalTime"),
    difficulty: $("difficulty"),
    confidence: $("confidence"),
    confidenceText: $("confidenceText"),

    progressFill: $("progressFill"),
    progressText: $("progressText"),

    baseServingsText: $("baseServingsText"),
    servingsInput: $("servingsInput"),
    decreaseServings: $("decreaseServings"),
    increaseServings: $("increaseServings"),

    resetChecksBtn: $("resetChecksBtn"),
    cookingModeBtn: $("cookingModeBtn"),

    ingredientsCount: $("ingredientsCount"),
    ingredientsList: $("ingredientsList"),

    toolsList: $("toolsList"),

    stepsCount: $("stepsCount"),
    stepsList: $("stepsList"),

    totalPrice: $("totalPrice"),
    pricePerServing: $("pricePerServing"),
    shoppingListBtn: $("shoppingListBtn"),
    priceList: $("priceList"),

    tipsList: $("tipsList"),

    allergensSection: $("allergensSection"),
    allergensList: $("allergensList"),

    notesList: $("notesList"),
};

const state = {
    data: null,
    checkedIngredients: new Set(),
    checkedSteps: new Set(),
    cookingStepIndex: 0,
    lastLimit: null,
};

const DEFAULT_IMAGE = "https://images.unsplash.com/photo-1556911220-bff31c812dba?auto=format&fit=crop&w=1200&q=80";

function getYouTubeVideoId(url) {
    try {
        const parsed = new URL(url);

        if (parsed.hostname.includes("youtu.be")) {
            return parsed.pathname.split("/").filter(Boolean)[0] || null;
        }

        if (parsed.hostname.includes("youtube.com")) {
            if (parsed.pathname.startsWith("/shorts/")) {
                return parsed.pathname.split("/").filter(Boolean)[1] || null;
            }

            return parsed.searchParams.get("v");
        }
    } catch {
        return null;
    }

    return null;
}

function getVideoThumbnailUrl(sourceUrl, recipe = {}, meta = {}) {
    const candidates = [
        recipe.thumbnail_url,
        recipe.image_url,
        meta.thumbnail_url,
        meta.thumbnail,
        meta.cover,
        meta.image,
        meta.video_thumbnail,
    ].filter(Boolean);

    if (candidates.length) {
        return {
            url: candidates[0],
            source: "Miniature récupérée depuis la vidéo",
        };
    }

    const youtubeId = getYouTubeVideoId(sourceUrl);

    if (youtubeId) {
        return {
            url: `https://img.youtube.com/vi/${youtubeId}/maxresdefault.jpg`,
            source: "Miniature YouTube",
        };
    }

    return {
        url: DEFAULT_IMAGE,
        source: "Illustration par défaut, miniature non disponible",
    };
}

function setRecipeImage(sourceUrl, recipe = {}, meta = {}) {
    const thumbnail = getVideoThumbnailUrl(sourceUrl, recipe, meta);

    els.recipeImage.src = thumbnail.url;
    els.recipeImage.alt = recipe.title ?
        `Miniature ou illustration : ${recipe.title}` :
        "Miniature ou illustration de la recette";

    if (els.imageSourceText) {
        els.imageSourceText.textContent = thumbnail.source;
    }

    els.recipeImage.onerror = () => {
        els.recipeImage.onerror = null;
        els.recipeImage.src = DEFAULT_IMAGE;

        if (els.imageSourceText) {
            els.imageSourceText.textContent =
                "Illustration par défaut, miniature indisponible";
        }
    };
}

function setLoading(isLoading) {
    els.analyzeBtn.disabled = isLoading;
    els.buttonText.textContent = isLoading ? "Analyse..." : "Analyser la vidéo";
    els.buttonLoader.classList.toggle("hidden", !isLoading);
}

function setStatus(message = "", type = "neutral") {
    els.status.textContent = message;

    els.status.classList.remove(
        "text-error",
        "text-tertiary",
        "text-on-surface-variant"
    );

    if (type === "error") {
        els.status.classList.add("text-error");
    } else if (type === "success") {
        els.status.classList.add("text-tertiary");
    } else {
        els.status.classList.add("text-on-surface-variant");
    }
}

function clear(el) {
    if (el) el.replaceChildren();
}

function text(value, fallback = "—") {
    if (value === null || value === undefined || value === "") return fallback;
    return String(value);
}

function toNumber(value, fallback = null) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
}

function euro(value) {
    const number = toNumber(value);

    if (number === null) return "—";

    return new Intl.NumberFormat("fr-FR", {
        style: "currency",
        currency: "EUR",
        maximumFractionDigits: 2,
    }).format(number);
}

function formatQuantity(value) {
    const number = toNumber(value);

    if (number === null) return null;

    const rounded = Math.round(number * 100) / 100;

    return Number.isInteger(rounded) ?
        String(rounded) :
        String(rounded).replace(".", ",");
}

function createEl(tag, className, content) {
    const el = document.createElement(tag);

    if (className) el.className = className;
    if (content !== undefined && content !== null) el.textContent = content;

    return el;
}

function createEditable(tag, className, value, onChange) {
    const el = createEl(
        tag,
        `${className || ""} editable-field`.trim(),
        text(value, "")
    );

    el.contentEditable = "true";
    el.spellcheck = false;
    el.setAttribute("role", "textbox");
    el.setAttribute("title", "Clique pour modifier");

    el.addEventListener("click", (event) => event.stopPropagation());

    el.addEventListener("keydown", (event) => {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            el.blur();
        }
    });

    el.addEventListener("blur", () => {
        const nextValue = el.textContent.trim();
        onChange(nextValue);
    });

    return el;
}

function getRecipe() {
    return state.data?.recipe || null;
}

function getBaseServings() {
    return Math.max(1, toNumber(getRecipe()?.base_servings, 2));
}

function getTargetServings() {
    return Math.max(1, toNumber(els.servingsInput.value, getBaseServings()));
}

function getRatio() {
    return getTargetServings() / getBaseServings();
}

function scaleValue(value, scalable = true) {
    const number = toNumber(value);

    if (number === null) return null;

    return scalable ? number * getRatio() : number;
}

function getIngredientQuantityText(ingredient) {
    if (!ingredient) return "quantité inconnue";

    const scalable = ingredient.scalable !== false;
    const quantity = scaleValue(ingredient.quantity, scalable);

    if (quantity === null) {
        return text(ingredient.display_quantity, "quantité au goût");
    }

    return `${formatQuantity(quantity)} ${ingredient.unit || ""}`.trim();
}

function getIngredientPrice(ingredient) {
    if (!ingredient) return null;

    const basePrice = toNumber(ingredient.estimated_price_eur);

    if (basePrice === null) return null;

    return ingredient.scalable === false ? basePrice : basePrice * getRatio();
}

function getTotalPrice() {
    const ingredients = getRecipe()?.ingredients || [];

    return ingredients.reduce((sum, ingredient) => {
        const price = getIngredientPrice(ingredient);
        return sum + (price || 0);
    }, 0);
}

function getConfidenceMeta(confidence) {
    const percent = Math.max(
        0,
        Math.min(100, Math.round((toNumber(confidence, 0) || 0) * 100))
    );

    if (percent >= 85) {
        return {
            percent,
            label: `Très fiable · ${percent}%`,
            className: "confidence-badge confidence-high",
        };
    }

    if (percent >= 60) {
        return {
            percent,
            label: `À vérifier · ${percent}%`,
            className: "confidence-badge confidence-mid",
        };
    }

    return {
        percent,
        label: `Très estimé · ${percent}%`,
        className: "confidence-badge confidence-low",
    };
}

function normalizeGeminiPayload(payload) {
    const data = payload?.data?.gemini || payload?.data || payload?.gemini || payload;

    if (!data || typeof data !== "object") {
        throw new Error("Réponse API invalide");
    }

    if (!data.recipe) data.recipe = {};

    data.recipe.ingredients = Array.isArray(data.recipe.ingredients) ?
        data.recipe.ingredients :
        [];

    data.recipe.steps = Array.isArray(data.recipe.steps) ? data.recipe.steps : [];
    data.recipe.tools = Array.isArray(data.recipe.tools) ? data.recipe.tools : [];
    data.recipe.tips = Array.isArray(data.recipe.tips) ? data.recipe.tips : [];
    data.recipe.tags = Array.isArray(data.recipe.tags) ? data.recipe.tags : [];

    data.recipe.possible_allergens = Array.isArray(data.recipe.possible_allergens) ?
        data.recipe.possible_allergens :
        [];

    data.notes = Array.isArray(data.notes) ? data.notes : [];

    data.source_url = data.source_url || payload?.source_url || payload?.url || null;
    data.meta = data.meta || payload?.meta || payload?.data?.meta || {};

    return data;
}

function updateProgress() {
    const recipe = getRecipe();

    if (!recipe) return;

    const ingredientsTotal = recipe.ingredients.length;
    const stepsTotal = recipe.steps.length;

    const total = ingredientsTotal + stepsTotal;
    const done = state.checkedIngredients.size + state.checkedSteps.size;

    const percent = total > 0 ? Math.round((done / total) * 100) : 0;

    els.progressText.textContent = `${percent}%`;
    els.progressFill.style.width = `${percent}%`;
}

function renderTags(tags = []) {
    clear(els.recipeTags);

    const visibleTags = tags.length ? tags.slice(0, 7) : ["recette"];

    visibleTags.forEach((tag) => {
        els.recipeTags.appendChild(createEl("span", "tag", tag));
    });
}

function renderIngredients() {
    const recipe = getRecipe();

    if (!recipe) return;

    clear(els.ingredientsList);

    els.ingredientsCount.textContent = `${recipe.ingredients.length} item${
    recipe.ingredients.length > 1 ? "s" : ""
  }`;

    if (!recipe.ingredients.length) {
        els.ingredientsList.appendChild(
            createEl("p", "text-sm text-on-surface-variant", "Aucun ingrédient détecté.")
        );
        return;
    }

    recipe.ingredients.forEach((ingredient, index) => {
        const id = `ingredient-${index}`;

        const item = createEl("div", "check-item");

        if (state.checkedIngredients.has(id)) {
            item.classList.add("done");
        }

        const checkbox = createEl("input");
        checkbox.type = "checkbox";
        checkbox.checked = state.checkedIngredients.has(id);

        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                state.checkedIngredients.add(id);
            } else {
                state.checkedIngredients.delete(id);
            }

            item.classList.toggle("done", checkbox.checked);
            updateProgress();
        });

        const content = createEl("div", "flex-1 min-w-0 pr-2");

        const line = createEl(
            "div",
            "main-text flex flex-wrap items-center gap-x-2 gap-y-1"
        );

        line.appendChild(
            createEl("span", "text-on-surface-variant", getIngredientQuantityText(ingredient))
        );

        line.appendChild(
            createEditable("span", "font-black", text(ingredient.name, "ingrédient"), (value) => {
                ingredient.name = value || "ingrédient";
                renderPrices();
            })
        );

        const details = [];

        if (ingredient.optional) details.push("optionnel");
        if (ingredient.note) details.push(ingredient.note);

        content.appendChild(line);
        content.appendChild(createEl("div", "edit-hint", "Modifier le nom en cliquant dessus"));

        if (details.length) {
            content.appendChild(createEl("div", "sub-text", details.join(" · ")));
        }

        const price = getIngredientPrice(ingredient);
        const priceBadge =
            price !== null ? createEl("span", "price-badge", `≈ ${euro(price)}`) : null;

        item.appendChild(checkbox);
        item.appendChild(content);

        if (priceBadge) {
            item.appendChild(priceBadge);
        }

        els.ingredientsList.appendChild(item);
    });
}

function renderPrices() {
    const recipe = getRecipe();

    if (!recipe) return;

    clear(els.priceList);

    recipe.ingredients.forEach((ingredient) => {
        const item = createEl("div", "price-item");

        const left = createEl("div");

        const name = createEl("div", "main-text", text(ingredient.name, "ingrédient"));
        const qty = createEl("div", "sub-text", getIngredientQuantityText(ingredient));

        const price = createEl(
            "strong",
            "text-primary font-black whitespace-nowrap",
            euro(getIngredientPrice(ingredient))
        );

        const priceEditor = createEl(
            "button",
            "text-[11px] font-black text-primary hover:underline mt-1",
            "Corriger le prix"
        );

        priceEditor.type = "button";

        priceEditor.addEventListener("click", () => {
            const current = getIngredientPrice(ingredient);

            const next = prompt(
                `Prix estimé pour ${ingredient.name} avec les portions actuelles (€)`,
                current !== null ? String(Math.round(current * 100) / 100) : ""
            );

            if (next === null) return;

            const parsed = Number(String(next).replace(",", "."));

            if (!Number.isFinite(parsed) || parsed < 0) {
                setStatus("Prix invalide.", "error");
                return;
            }

            ingredient.estimated_price_eur =
                ingredient.scalable === false ? parsed : parsed / getRatio();

            ingredient.price_note = "Prix corrigé manuellement";

            refreshScaledData();
            setStatus("Prix corrigé.", "success");
        });

        left.appendChild(name);
        left.appendChild(qty);

        if (ingredient.price_note) {
            left.appendChild(createEl("div", "sub-text opacity-70", ingredient.price_note));
        }

        left.appendChild(priceEditor);

        item.appendChild(left);
        item.appendChild(price);

        els.priceList.appendChild(item);
    });

    const total = getTotalPrice();
    const servings = getTargetServings();

    els.totalPrice.textContent = euro(total);
    els.pricePerServing.textContent = euro(total / servings);
}

function renderSteps() {
    const recipe = getRecipe();

    if (!recipe) return;

    clear(els.stepsList);

    els.stepsCount.textContent = `${recipe.steps.length} étape${
    recipe.steps.length > 1 ? "s" : ""
  }`;

    if (!recipe.steps.length) {
        els.stepsList.appendChild(
            createEl("p", "text-sm text-on-surface-variant", "Aucune étape détectée.")
        );
        return;
    }

    recipe.steps.forEach((step, index) => {
        const id = `step-${index}`;

        const item = createEl("div", "step-item");

        if (state.checkedSteps.has(id)) {
            item.classList.add("done");
        }

        const checkbox = createEl("input");
        checkbox.type = "checkbox";
        checkbox.checked = state.checkedSteps.has(id);

        checkbox.addEventListener("change", () => {
            if (checkbox.checked) {
                state.checkedSteps.add(id);
            } else {
                state.checkedSteps.delete(id);
            }

            item.classList.toggle("done", checkbox.checked);
            updateProgress();
        });

        const content = createEl("div", "flex-1");

        content.appendChild(createEl("div", "main-text", `Étape ${step.order || index + 1}`));

        content.appendChild(
            createEditable("div", "sub-text", text(step.instruction, "Instruction manquante"), (value) => {
                step.instruction = value || "Instruction manquante";
            })
        );

        content.appendChild(createEl("div", "edit-hint", "Modifier l’étape en cliquant dessus"));

        item.appendChild(checkbox);
        item.appendChild(content);

        els.stepsList.appendChild(item);
    });
}

function renderTools(tools = []) {
    clear(els.toolsList);

    if (!tools.length) {
        els.toolsList.appendChild(createEl("span", "chip", "Aucun ustensile détecté"));
        return;
    }

    tools.forEach((tool) => {
        els.toolsList.appendChild(createEl("span", "chip", tool));
    });
}

function renderTips(tips = []) {
    clear(els.tipsList);

    if (!tips.length) {
        els.tipsList.appendChild(createEl("li", "", "Aucun conseil particulier."));
        return;
    }

    tips.forEach((tip, index) => {
        const li = createEl("li");

        li.appendChild(
            createEditable("span", "", tip, (value) => {
                tips[index] = value || "Conseil vide";
            })
        );

        els.tipsList.appendChild(li);
    });
}

function renderAllergens(allergens = []) {
    clear(els.allergensList);

    const cleanAllergens = allergens
        .map((item) => String(item || "").trim())
        .filter(Boolean);

    if (!cleanAllergens.length) {
        els.allergensSection.classList.add("hidden");
        return;
    }

    els.allergensSection.classList.remove("hidden");

    cleanAllergens.forEach((allergen) => {
        els.allergensList.appendChild(
            createEl("span", "chip bg-primary-fixed text-on-primary-fixed-variant", allergen)
        );
    });
}

function renderNotes(notes = []) {
    clear(els.notesList);

    if (!notes.length) {
        els.notesList.appendChild(createEl("li", "", "Aucune note particulière."));
        return;
    }

    notes.forEach((note) => {
        els.notesList.appendChild(createEl("li", "", note));
    });
}

function refreshScaledData() {
    if (!state.data) return;

    renderIngredients();
    renderPrices();
    updateProgress();
}

function resetChecks() {
    state.checkedIngredients = new Set();
    state.checkedSteps = new Set();

    renderIngredients();
    renderSteps();
    updateProgress();

    setStatus("Progression réinitialisée.", "success");
}

function renderConfidence(confidence) {
    const meta = getConfidenceMeta(confidence);

    els.confidence.className = meta.className;

    els.confidence.innerHTML = `
    <span class="material-symbols-outlined text-lg">verified</span>
    <span id="confidenceText">${meta.label}</span>
  `;
}

function makeTitleAndDescriptionEditable(recipe) {
    els.recipeTitle.contentEditable = "true";
    els.recipeTitle.spellcheck = false;
    els.recipeTitle.classList.add("editable-field");

    els.recipeTitle.onblur = () => {
        recipe.title = els.recipeTitle.textContent.trim() || "Recette détectée";
    };

    els.recipeDescription.contentEditable = "true";
    els.recipeDescription.spellcheck = false;
    els.recipeDescription.classList.add("editable-field");

    els.recipeDescription.onblur = () => {
        recipe.short_description =
            els.recipeDescription.textContent.trim() || "Description non disponible.";
    };
}

function renderRecipe(data, limit = null) {
    state.data = data;
    state.checkedIngredients = new Set();
    state.checkedSteps = new Set();
    state.lastLimit = limit;

    if (!data.recipe_detected) {
        els.recipeCard.classList.add("hidden");
        els.emptyState.classList.remove("hidden");

        setStatus(
            data.fallback?.message || "Aucune recette claire détectée dans cette vidéo.",
            "error"
        );

        return;
    }

    const recipe = data.recipe;
    const baseServings = getBaseServings();

    els.recipeTitle.textContent = text(recipe.title, "Recette détectée");
    els.recipeDescription.textContent = text(
        recipe.short_description,
        "Description non disponible."
    );

    makeTitleAndDescriptionEditable(recipe);

    setRecipeImage(data.source_url || els.urlInput.value.trim(), recipe, data.meta);

    els.totalTime.textContent = recipe.total_time_minutes ?
        `${recipe.total_time_minutes} min` :
        "Temps inconnu";

    els.difficulty.textContent = text(recipe.difficulty, "Difficulté inconnue");

    renderConfidence(data.confidence);

    els.servingsInput.value = baseServings;

    els.baseServingsText.textContent = `Base : ${baseServings} personne${
    baseServings > 1 ? "s" : ""
  }`;

    renderTags(recipe.tags);
    renderIngredients();
    renderPrices();
    renderSteps();
    renderTools(recipe.tools);
    renderTips(recipe.tips);
    renderAllergens(recipe.possible_allergens);
    renderNotes(data.notes);
    updateProgress();

    els.emptyState.classList.add("hidden");
    els.recipeCard.classList.remove("hidden");

    if (limit) {
        setStatus(
            `Recette générée. Il te reste ${limit.remaining} analyse(s) aujourd'hui.`,
            "success"
        );
    } else {
        setStatus(
            "Recette générée avec succès. Tu peux corriger le texte directement.",
            "success"
        );
    }

    els.recipeCard.scrollIntoView({
        behavior: "smooth",
        block: "start",
    });
}

async function analyzeVideo() {
    const url = els.urlInput.value.trim();

    if (!url) {
        setStatus("Colle un lien avant de lancer l’analyse.", "error");
        els.urlInput.focus();
        return;
    }

    try {
        new URL(url);
    } catch {
        setStatus("Le lien ne semble pas valide.", "error");
        els.urlInput.focus();
        return;
    }

    try {
        setLoading(true);
        setStatus("Téléchargement, extraction audio et analyse IA...", "neutral");

        const response = await fetch("/api/analyze", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                url
            }),
        });

        const payload = await response.json().catch(() => null);

        if (!response.ok || payload?.success === false) {
            if (response.status === 429) {
                throw new Error(
                    payload?.error ||
                    "Limite quotidienne atteinte. Tu peux analyser 3 vidéos par jour."
                );
            }

            throw new Error(payload?.error || `Erreur serveur ${response.status}`);
        }

        const data = normalizeGeminiPayload(payload);

        data.source_url = data.source_url || url;

        renderRecipe(data, payload.limit || null);
    } catch (error) {
        console.error(error);
        setStatus(error.message || "Erreur pendant l’analyse.", "error");
    } finally {
        setLoading(false);
    }
}

function buildShoppingListText() {
    const recipe = getRecipe();

    if (!recipe) return "";

    const lines = [
        `Liste de courses — ${text(recipe.title, "Recette")}`,
        `Pour ${getTargetServings()} personne${getTargetServings() > 1 ? "s" : ""}`,
        "",
    ];

    recipe.ingredients.forEach((ingredient) => {
        lines.push(
            `- ${getIngredientQuantityText(ingredient)} ${text(
        ingredient.name,
        "ingrédient"
      )}`.trim()
        );
    });

    return lines.join("\n");
}

async function copyShoppingList() {
    const list = buildShoppingListText();

    if (!list) return;

    try {
        await navigator.clipboard.writeText(list);
        setStatus("Liste de courses copiée.", "success");
    } catch {
        setStatus("Impossible de copier automatiquement la liste.", "error");
    }
}

function getCookingSteps() {
    return getRecipe()?.steps || [];
}

function openCookingMode() {
    const steps = getCookingSteps();

    if (!steps.length) {
        setStatus("Aucune étape disponible pour le mode cuisine.", "error");
        return;
    }

    state.cookingStepIndex = 0;

    const overlay = createEl("div", "cooking-overlay");

    overlay.id = "cookingOverlay";

    overlay.innerHTML = `
    <div class="cooking-card">
      <div class="flex items-start justify-between gap-4 mb-8">
        <div>
          <p class="text-xs font-black uppercase tracking-widest text-primary mb-2" id="cookingCounter"></p>
          <h2 class="text-3xl md:text-5xl font-black text-primary font-display leading-none">Mode cuisine</h2>
        </div>

        <button class="w-11 h-11 rounded-2xl bg-surface-container text-on-surface font-black hover:bg-primary-fixed transition-colors" id="closeCookingMode" type="button">×</button>
      </div>

      <div class="flex flex-wrap gap-2 mb-8" id="cookingDots"></div>

      <div class="rounded-[1.6rem] bg-surface-container-low p-6 md:p-8 border border-outline-variant/50 mb-8">
        <p class="text-xl md:text-3xl font-black leading-relaxed text-on-surface" id="cookingInstruction"></p>
      </div>

      <div class="flex flex-col sm:flex-row gap-3 justify-between">
        <button class="px-5 py-4 rounded-2xl bg-surface-container font-black hover:bg-primary-fixed transition-colors" id="prevCookingStep" type="button">Précédent</button>

        <button class="px-5 py-4 rounded-2xl bg-tertiary text-on-tertiary font-black hover:brightness-110 transition-all" id="doneCookingStep" type="button">Valider cette étape</button>

        <button class="px-5 py-4 rounded-2xl bg-primary text-on-primary font-black hover:brightness-110 transition-all" id="nextCookingStep" type="button">Suivant</button>
      </div>

      <p class="text-xs text-on-surface-variant/60 font-bold mt-6 text-center">
        Raccourcis : Entrée = valider · ←/→ = naviguer · Échap = fermer
      </p>
    </div>
  `;

    document.body.appendChild(overlay);

    const close = () => {
        document.removeEventListener("keydown", onKeyDown);
        overlay.remove();
        renderSteps();
        updateProgress();
    };

    const renderCookingStep = () => {
        const step = steps[state.cookingStepIndex];
        const stepId = `step-${state.cookingStepIndex}`;

        $("cookingCounter").textContent = `Étape ${state.cookingStepIndex + 1} sur ${
      steps.length
    }`;

        $("cookingInstruction").textContent =
            step.instruction || "Instruction manquante";

        $("doneCookingStep").textContent = state.checkedSteps.has(stepId) ?
            "Étape validée" :
            "Valider cette étape";

        const dots = $("cookingDots");

        dots.replaceChildren();

        steps.forEach((_, index) => {
            const dot = createEl("span", "cooking-progress-dot");

            if (index === state.cookingStepIndex) {
                dot.classList.add("active");
            }

            if (state.checkedSteps.has(`step-${index}`)) {
                dot.classList.add("done");
            }

            dots.appendChild(dot);
        });
    };

    const goPrev = () => {
        state.cookingStepIndex = Math.max(0, state.cookingStepIndex - 1);
        renderCookingStep();
    };

    const goNext = () => {
        state.cookingStepIndex = Math.min(steps.length - 1, state.cookingStepIndex + 1);
        renderCookingStep();
    };

    const markDone = () => {
        state.checkedSteps.add(`step-${state.cookingStepIndex}`);
        updateProgress();

        if (state.cookingStepIndex < steps.length - 1) {
            state.cookingStepIndex += 1;
        }

        renderCookingStep();
    };

    function onKeyDown(event) {
        if (event.key === "Escape") close();
        if (event.key === "ArrowLeft") goPrev();
        if (event.key === "ArrowRight") goNext();
        if (event.key === "Enter") markDone();
    }

    $("closeCookingMode").addEventListener("click", close);
    $("prevCookingStep").addEventListener("click", goPrev);
    $("nextCookingStep").addEventListener("click", goNext);
    $("doneCookingStep").addEventListener("click", markDone);

    document.addEventListener("keydown", onKeyDown);

    renderCookingStep();
}

function bindEvents() {
    els.analyzeBtn.addEventListener("click", analyzeVideo);

    els.urlInput.addEventListener("keydown", (event) => {
        if (event.key === "Enter") analyzeVideo();
    });

    els.servingsInput.addEventListener("input", () => {
        const value = Math.max(1, toNumber(els.servingsInput.value, 1));

        els.servingsInput.value = value;

        refreshScaledData();
    });

    els.decreaseServings.addEventListener("click", () => {
        els.servingsInput.value = Math.max(1, getTargetServings() - 1);
        refreshScaledData();
    });

    els.increaseServings.addEventListener("click", () => {
        els.servingsInput.value = getTargetServings() + 1;
        refreshScaledData();
    });

    els.shoppingListBtn?.addEventListener("click", copyShoppingList);

    els.resetChecksBtn?.addEventListener("click", resetChecks);
    els.cookingModeBtn?.addEventListener("click", openCookingMode);

    window.addEventListener("scroll", () => {
        els.topNav?.classList.toggle("nav-scrolled", window.scrollY > 8);
    });
}

bindEvents();