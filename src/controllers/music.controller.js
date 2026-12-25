const http = require("http");
const https = require("https");
const musicModel = require("../models/music.model");
const albumModel = require("../models/album.model");
const { uploadFile } = require("../services/storage.service");

const IMAGEKIT_TRANSFORM = "w-800,h-800,c-at_max,q-85";

function optimizeImageUrl(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return rawUrl;
    try {
        const parsed = new URL(rawUrl);
        if (!parsed.hostname.endsWith("imagekit.io")) {
            return rawUrl;
        }
        // Replace legacy thumbnail path transform (e.g. /tr:n-ik_ml_thumbnail/)
        // and apply a safe max-dimension transform so >25MP uploads don't return HTTP 400 (ELIMIT).
        parsed.pathname = parsed.pathname.replace(/\/tr:[^/]+\//, "/");
        parsed.searchParams.set("tr", IMAGEKIT_TRANSFORM);
        return parsed.toString();
    } catch {
        return rawUrl;
    }
}

function formatMusic(musicDoc) {
    if (!musicDoc) return musicDoc;
    const obj = typeof musicDoc.toObject === "function" ? musicDoc.toObject() : { ...musicDoc };
    if (obj.image) {
        obj.image = optimizeImageUrl(obj.image);
    }
    return obj;
}

function formatAlbum(albumDoc) {
    if (!albumDoc) return albumDoc;
    const obj = typeof albumDoc.toObject === "function" ? albumDoc.toObject() : { ...albumDoc };
    if (Array.isArray(obj.musics)) {
        obj.musics = obj.musics.map((m) =>
            m && typeof m === "object" && m.image ? formatMusic(m) : m
        );
    }
    return obj;
}

async function createMusic(req, res) {
    try {
        const { title, albumId } = req.body;

        const musicFile = req.files?.music?.[0];
        const imageFile = req.files?.image?.[0];

        if (!title || !title.trim()) {
            return res.status(400).json({
                message: "Song title is required"
            });
        }

        if (!musicFile || !imageFile) {
            return res.status(400).json({
                message: "Both music and image files are required"
            });
        }

        const musicResult = await uploadFile(
            musicFile.buffer,
            musicFile.originalname,
            "Music"
        );

        const imageResult = await uploadFile(
            imageFile.buffer,
            imageFile.originalname,
            "Images"
        );

        const music = await musicModel.create({
            uri: musicResult.url,
            image: optimizeImageUrl(imageResult.url || imageResult.thumbnailUrl),
            title: title.trim(),
            artist: req.user.id
        });

        if (albumId) {
            await albumModel.findOneAndUpdate(
                { _id: albumId, artist: req.user.id },
                { $addToSet: { musics: music._id } }
            );
        }

        const populated = await musicModel
            .findById(music._id)
            .populate("artist", "username email");

        return res.status(201).json({
            message: "Music uploaded successfully",
            music: formatMusic(populated)
        });
    } catch (error) {
        console.error("Music upload error:", error);

        return res.status(500).json({
            message: "Music upload failed",
            error: error.message
        });
    }
}

async function createAlbum(req, res) {
    try {
        const { title, musics = [] } = req.body;

        if (!title || !title.trim()) {
            return res.status(400).json({
                message: "Album title is required"
            });
        }

        const album = await albumModel.create({
            title: title.trim(),
            artist: req.user.id,
            musics: Array.isArray(musics) ? musics : []
        });

        return res.status(201).json({
            message: "Album created successfully",
            album: {
                id: album._id,
                _id: album._id,
                title: album.title,
                artist: album.artist,
                musics: album.musics
            }
        });
    } catch (error) {
        return res.status(500).json({
            message: "Album creation failed",
            error: error.message
        });
    }
}

async function getAllMusic(req, res) {
    try {
        const musics = await musicModel
            .find()
            .sort({ _id: -1 })
            .limit(100)
            .populate("artist", "username email");

        return res.status(200).json({
            message: "Music fetch successfully",
            musics: musics.map(formatMusic)
        });
    } catch (error) {
        return res.status(500).json({
            message: "Failed to fetch music",
            error: error.message
        });
    }
}

async function getArtistMusic(req, res) {
    try {
        const musics = await musicModel
            .find({ artist: req.user.id })
            .sort({ _id: -1 })
            .populate("artist", "username email");

        return res.status(200).json({
            message: "Artist music fetched successfully",
            musics: musics.map(formatMusic)
        });
    } catch (error) {
        return res.status(500).json({
            message: "Failed to fetch artist music",
            error: error.message
        });
    }
}

async function getAllAlbums(req, res) {
    try {
        const albums = await albumModel
            .find()
            .sort({ _id: -1 })
            .select("title artist musics")
            .populate("artist", "username email")
            .populate("musics", "title image uri");

        return res.status(200).json({
            message: "Album fetched successfully",
            albums: albums.map(formatAlbum)
        });
    } catch (error) {
        return res.status(500).json({
            message: "Failed to fetch albums",
            error: error.message
        });
    }
}

async function getArtistAlbums(req, res) {
    try {
        const albums = await albumModel
            .find({ artist: req.user.id })
            .sort({ _id: -1 })
            .populate("artist", "username email")
            .populate("musics", "title image uri");

        return res.status(200).json({
            message: "Artist albums fetched successfully",
            albums: albums.map(formatAlbum)
        });
    } catch (error) {
        return res.status(500).json({
            message: "Failed to fetch artist albums",
            error: error.message
        });
    }
}

async function getAlbumById(req, res) {
    try {
        const albumId = req.params.albumId;

        const album = await albumModel
            .findById(albumId)
            .populate("artist", "username email")
            .populate({
                path: "musics",
                populate: { path: "artist", select: "username email" }
            });

        if (!album) {
            return res.status(404).json({
                message: "Album not found"
            });
        }

        return res.status(200).json({
            message: "Album fetched successfully",
            album: formatAlbum(album)
        });
    } catch (error) {
        return res.status(500).json({
            message: "Failed to fetch album",
            error: error.message
        });
    }
}

async function streamMusic(req, res) {
    try {
        const music = await musicModel.findById(req.params.musicId).select("uri");
        if (!music || !music.uri) {
            return res.status(404).json({ message: "Music not found" });
        }

        const targetUrl = new URL(music.uri);
        const client = targetUrl.protocol === "http:" ? http : https;
        const headers = {};
        if (req.headers.range) {
            headers.Range = req.headers.range;
        }

        const proxyReq = client.get(targetUrl, { headers, autoSelectFamily: true }, (upstream) => {
            res.status(upstream.statusCode || 200);
            res.setHeader("Content-Type", upstream.headers["content-type"] || "audio/mpeg");
            res.setHeader("Accept-Ranges", upstream.headers["accept-ranges"] || "bytes");
            if (upstream.headers["content-length"]) {
                res.setHeader("Content-Length", upstream.headers["content-length"]);
            }
            if (upstream.headers["content-range"]) {
                res.setHeader("Content-Range", upstream.headers["content-range"]);
            }
            upstream.pipe(res);
        });

        proxyReq.on("error", (err) => {
            console.error("Stream error:", err);
            if (!res.headersSent) {
                res.status(500).json({ message: "Failed to stream audio" });
            } else {
                res.end();
            }
        });
    } catch (error) {
        console.error("Stream error:", error);
        if (!res.headersSent) {
            return res.status(500).json({ message: "Failed to stream audio" });
        }
        res.end();
    }
}

module.exports = {
    createMusic,
    createAlbum,
    getAllMusic,
    getArtistMusic,
    getAllAlbums,
    getArtistAlbums,
    getAlbumById,
    streamMusic
};
