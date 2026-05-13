const path = require("path");

const { getDownloadDir, downloadFile, copyFileToDownloads } = require("../util/file");
const { analyzeAudioWithGemini } = require("./gemini");

async function prepareAudio(audio) {
    let outputPath;

    if (audio.startsWith("http")) {
        const outputDir = getDownloadDir();
        outputPath = path.join(outputDir, `audio_${Date.now()}.mp3`);

        await downloadFile(audio, outputPath);

        console.log("Audio téléchargé :", outputPath);
    } else {
        outputPath = copyFileToDownloads(audio);

        console.log("Audio copié :", outputPath);
    }

    return outputPath;
}

async function processAudio(audio) {
    const audioPath = await prepareAudio(audio);
    const geminiResult = await analyzeAudioWithGemini(audioPath);

    console.log("Réponse Gemini :", geminiResult);

    return {
        type: "audio",
        filePath: audioPath,
        gemini: geminiResult,
    };
}

module.exports = {
    prepareAudio,
    processAudio,
};