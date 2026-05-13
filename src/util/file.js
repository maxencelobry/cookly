const fs = require("fs");
const path = require("path");
const os = require("os");
const axios = require("axios");

function ensureDir(dirPath) {
    fs.mkdirSync(dirPath, {
        recursive: true
    });
}

function getDownloadDir() {
    const outputDir = path.join(os.homedir(), "downloads");
    ensureDir(outputDir);
    return outputDir;
}

function getTempFile(extension) {
    return path.join(os.tmpdir(), `${Date.now()}_${Math.random().toString(36).slice(2)}.${extension}`);
}

async function downloadFile(url, outputPath) {
    const response = await axios({
        url,
        method: "GET",
        responseType: "stream",
    });

    const writer = fs.createWriteStream(outputPath);
    response.data.pipe(writer);

    await new Promise((resolve, reject) => {
        writer.on("finish", resolve);
        writer.on("error", reject);
    });

    return outputPath;
}

function copyFileToDownloads(filePath) {
    const outputDir = getDownloadDir();
    const outputPath = path.join(outputDir, path.basename(filePath));

    fs.copyFileSync(filePath, outputPath);

    return outputPath;
}

function safeDelete(filePath) {
    try {
        if (filePath && fs.existsSync(filePath)) {
            fs.unlinkSync(filePath);
        }
    } catch (error) {
        console.warn("Impossible de supprimer le fichier :", filePath, error.message);
    }
}

module.exports = {
    ensureDir,
    getDownloadDir,
    getTempFile,
    downloadFile,
    copyFileToDownloads,
    safeDelete,
};