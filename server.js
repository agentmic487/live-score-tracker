const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const webpush = require('web-push');
const cors = require('cors');

const app = express();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: '*' } });

app.use(cors());
app.use(express.json());
app.use(express.static('public'));

const publicVapidKey = process.env.VAPID_PUBLIC_KEY || 'YOUR_PUBLIC_VAPID_KEY';
const privateVapidKey = process.env.VAPID_PRIVATE_KEY || 'YOUR_PRIVATE_VAPID_KEY';

if (publicVapidKey !== 'YOUR_PUBLIC_VAPID_KEY') {
  webpush.setVapidDetails('mailto:admin@example.com', publicVapidKey, privateVapidKey);
}

let subscriptions = [];

// Endpoint to register phone for notifications
app.post('/api/subscribe', (req, res) => {
  const subscription = req.body;
  subscriptions.push(subscription);
  res.status(201).json({ status: 'Subscribed' });
});

// Sportmonks Webhook Receiver
app.post('/api/webhook/sportmonks', (req, res) => {
  const event = req.body;
  res.status(200).send('OK');

  console.log('[SPORTMONKS WEBHOOK RECEIVED]:', JSON.stringify(event));

  const matchUpdate = {
    type: 'GOAL',
    matchId: event.match_id || 'MATCH-01',
    minute: event.minute || '74',
    scorer: event.player_name || 'Striker',
    team: event.team_name || 'Home Team',
    score: event.current_score || '1 - 0',
    timestamp: new Date().toLocaleTimeString()
  };

  // 1. Broadcast immediately to open browser screens (<100ms)
  io.emit('match_event', matchUpdate);

  // 2. Web push notification to phones
  if (publicVapidKey !== 'YOUR_PUBLIC_VAPID_KEY') {
    const payload = JSON.stringify({
      title: `⚽ GOAL! ${matchUpdate.team}`,
      body: `${matchUpdate.scorer} (${matchUpdate.minute}') - Score: ${matchUpdate.score}`
    });

    subscriptions.forEach(sub => {
      webpush.sendNotification(sub, payload).catch(err => console.error('Push error:', err));
    });
  }
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => console.log(`Live server running on port ${PORT}`));
