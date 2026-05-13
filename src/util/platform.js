function parseSocialLink(url) {
    if (!url) return null;

    const cleanUrl = url.toLowerCase();

    if (cleanUrl.includes("instagram.com")) return "instagram";
    if (cleanUrl.includes("tiktok.com")) return "tiktok";
    if (
        cleanUrl.includes("youtube.com/shorts") ||
        cleanUrl.includes("youtu.be") ||
        cleanUrl.includes("youtube.com/watch")
    ) {
        return "youtube";
    }
    if (
        cleanUrl.includes("facebook.com/reel") ||
        cleanUrl.includes("fb.watch")
    ) {
        return "facebook";
    }

    return null;
}

module.exports = {
    parseSocialLink,
};