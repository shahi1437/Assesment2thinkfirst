const { expireOverduePosts } = require('./foodPostModel');

function startExpiryScheduler(intervalMs = 60_000) {
  const timer = setInterval(() => {
    expireOverduePosts().catch((error) => {
      console.error('Unable to expire overdue food posts:', error.message);
    });
  }, intervalMs);
  return () => clearInterval(timer);
}

module.exports = { startExpiryScheduler };
