const { spawn } = require("child_process");
const ffmpegPath = require("ffmpeg-static");

const { getTempFile, downloadFile, safeDelete } = require("../util/file");
const { processAudio } = require("./audio");

async function extractAudioFromVideo(videoPath, audioPath) {
    await new Promise((resolve, reject) => {
        const ffmpeg = spawn(ffmpegPath, [
            "-y",
            "-i",
            videoPath,
            "-vn",
            "-ac",
            "1",
            "-ar",
            "16000",
            "-b:a",
            "64k",
            audioPath,
        ]);

        ffmpeg.stderr.on("data", (data) => {
            const log = data.toString();

            if (log.includes("Error") || log.includes("Invalid")) {
                console.log("ffmpeg:", log);
            }
        });

        ffmpeg.on("error", reject);

        ffmpeg.on("close", (code) => {
            if (code === 0) {
                resolve();
            } else {
                reject(new Error(`ffmpeg exited with code ${code}`));
            }
        });
    });

    return audioPath;
}

async function processVideo(videoUrl) {
    const tmpVideo = getTempFile("mp4");
    const tmpAudio = getTempFile("mp3");

    try {
        await downloadFile(videoUrl, tmpVideo);

        console.log("Vidéo téléchargée :", tmpVideo);

        await extractAudioFromVideo(tmpVideo, tmpAudio);

        console.log("Audio extrait :", tmpAudio);

        return await processAudio(tmpAudio);
    } finally {
        safeDelete(tmpVideo);
        safeDelete(tmpAudio);
    }
}

module.exports = {
    extractAudioFromVideo,
    processVideo,
};