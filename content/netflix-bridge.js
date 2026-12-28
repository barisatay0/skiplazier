/**
 * SkipLazier — Netflix seek bridge
 * Runs in the page's own world. Setting video.currentTime on Netflix stops playback with
 * error M7375, so seeks have to go through Netflix's player API, which the isolated
 * content script cannot reach. Cancelling the event tells content.js the seek was made.
 */
window.addEventListener('skiplazier:seek', (event) => {
  try {
    const { videoPlayer } = window.netflix.appContext.state.playerApp.getAPI();
    const sessions = videoPlayer.getAllPlayerSessionIds();
    const sessionId = sessions.find((id) => String(id).startsWith('watch')) ?? sessions[0];
    videoPlayer.getVideoPlayerBySessionId(sessionId).seek(Math.round(event.detail * 1000));
    event.preventDefault();
  } catch (err) {
    console.warn('[SkipLazier] Netflix player API unavailable:', err.message);
  }
});
