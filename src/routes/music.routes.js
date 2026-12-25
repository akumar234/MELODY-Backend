const express = require('express');
const musicController = require('../controllers/music.controller');
const authMiddleware = require('../middleware/auth.middleware');
const multer = require('multer');

const upload = multer({
    storage: multer.memoryStorage()
});

const router = express.Router();

router.post('/upload', authMiddleware.authArtist, upload.fields([
    { name: 'music', maxCount: 1 },
    { name: 'image', maxCount: 1 }
]), musicController.createMusic);

router.post('/album', authMiddleware.authArtist, musicController.createAlbum);

router.get('/', musicController.getAllMusic);

router.get('/artist/songs', authMiddleware.authArtist, musicController.getArtistMusic);

router.get('/artist/albums', authMiddleware.authArtist, musicController.getArtistAlbums);

router.get('/albums', authMiddleware.authUser, musicController.getAllAlbums);

router.get('/albums/:albumId', authMiddleware.authUser, musicController.getAlbumById);

router.get('/:musicId/stream', musicController.streamMusic);

module.exports = router;
