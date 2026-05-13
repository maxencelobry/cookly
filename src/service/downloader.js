const { igdl, ttdl, youtube, fbdown } = require("btch-downloader");

const { parseSocialLink } = require("../util/platform");
const { processAudio } = require("./audio");
const { processVideo } = require("./video");

async function downloadInstagram(url) {
    const result = await igdl(url);
    const item = result?.result?.[0];

    if (!item?.url) {
        throw new Error("Impossible de récupérer la vidéo Instagram");
    }

    const processed = await processVideo(item.url);

    processed.meta = {
        platform: "instagram",
        source_url: url,
        thumbnail: item.thumbnail || item.cover || item.image || null,
    };

    processed.gemini.source_url = url;
    processed.gemini.meta = processed.meta;

    return processed;
}

async function downloadTikTok(url) {
    const result = await ttdl(url);

    if (!result) {
        throw new Error("Impossible de récupérer la vidéo TikTok");
    }

    console.log(result);

    const processed = await processVideo(result.video);

    processed.meta = {
        platform: "tiktok",
        source_url: url,
        thumbnail: result.thumbnail || result.cover || result.author?.avatar || null,
    };

    processed.gemini.source_url = url;
    processed.gemini.meta = processed.meta;

    return processed;
}

async function downloadYouTube(url) {
    const result = await youtube(url);

    if (!result) {
        throw new Error("Impossible de récupérer la vidéo YouTube");
    }

    const processed = result.mp3 ?
        await processAudio(result.mp3) :
        await processVideo(result.mp4);

    processed.meta = {
        platform: "youtube",
        source_url: url,
        thumbnail: result.thumbnail || null,
    };

    processed.gemini.source_url = url;
    processed.gemini.meta = processed.meta;

    return processed;
}

async function downloadFacebook(url) {
    const result = await fbdown(url);

    if (!result) {
        throw new Error("Impossible de récupérer la vidéo Facebook");
    }

    const videoUrl = result.Normal_video || result.HD || result.SD;

    if (!videoUrl) {
        throw new Error("Aucune vidéo Facebook trouvée");
    }

    return await processVideo(videoUrl);
}

async function processSocialRecipe(url) {
    const platform = parseSocialLink(url);

    if (!platform) {
        throw new Error("Plateforme non supportée");
    }

    console.log("Plateforme détectée :", platform);

    switch (platform) {
        case "instagram":
            return await downloadInstagram(url);

        case "tiktok":
            return await downloadTikTok(url);

        case "youtube":
            return await downloadYouTube(url);

        case "facebook":
            return await downloadFacebook(url);

        default:
            throw new Error("Plateforme non supportée");
    }
}

module.exports = {
    processSocialRecipe,
    downloadInstagram,
    downloadTikTok,
    downloadYouTube,
    downloadFacebook,
};