const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const db = require('./database');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

// REST APIs
app.get('/api/technicians', (req, res) => {
  // Return online technicians
  db.all(`SELECT * FROM users WHERE role = 'technician' AND isOnline = 1`, [], (err, rows) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(rows);
  });
});

app.post('/api/users/register', (req, res) => {
  const { role, name, fullName, specialty, price, hourlyRate, lat, lng, phone } = req.body;
  const id = uuidv4();
  
  const finalName = name || fullName || null;
  const finalPrice = price !== undefined ? price : (hourlyRate ? parseFloat(hourlyRate) : null);
  const finalSpecialty = specialty || null;
  const finalLat = lat || null;
  const finalLng = lng || null;
  const finalPhone = phone || null;

  db.run(
    `INSERT INTO users (id, role, name, specialty, price, lat, lng, phone, isOnline) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
    [id, role, finalName, finalSpecialty, finalPrice, finalLat, finalLng, finalPhone],
    function(err) {
      if (err) return res.status(500).json({ error: err.message });
      res.json({ id, role, name: finalName, specialty: finalSpecialty, price: finalPrice, lat: finalLat, lng: finalLng, phone: finalPhone, isOnline: 1 });
    }
  );
});

// Real-time Sockets
io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  // Technician updates their location
  socket.on('technician_update_location', (data) => {
    const { id, lat, lng } = data;
    db.run(`UPDATE users SET lat = ?, lng = ? WHERE id = ?`, [lat, lng, id]);
    // Broadcast the new location to all clients mapping technicians
    socket.broadcast.emit('technician_location_changed', data);
  });

  // Client requests a job
  socket.on('request_job', (data) => {
    const jobId = uuidv4();
    db.run(
      `INSERT INTO jobs (id, clientId, technicianId, serviceType, status, lat, lng) VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [jobId, data.clientId, data.technicianId, data.serviceType, 'pending', data.lat, data.lng],
      () => {
        // Send notification to the specific technician
        io.emit('new_job_request', { ...data, id: jobId });
      }
    );
  });
  
  // Technician accepts a job
  socket.on('accept_job', (data) => {
    const { jobId, technicianId } = data;
    db.run(`UPDATE jobs SET status = 'accepted' WHERE id = ?`, [jobId]);
    io.emit('job_accepted', data);
  });

  // Client updates on their own position (if tracking is continuous)
  socket.on('client_update_location', (data) => {
    socket.broadcast.emit('client_location_changed', data);
  });

  // Chat implementation
  socket.on('join_chat', (room) => {
    socket.join(room);
    console.log(`User ${socket.id} joined room ${room}`);
  });

  socket.on('send_message', (data) => {
    // data should have: room, sender, text, timestamp
    io.to(data.room).emit('receive_message', data);
  });

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend running on port ${PORT}`);
});
