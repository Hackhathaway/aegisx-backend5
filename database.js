const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const dbPath = path.resolve(__dirname, 'ubertech.db');
const db = new sqlite3.Database(dbPath);

db.serialize(() => {
  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      role TEXT,
      name TEXT,
      specialty TEXT,
      price REAL,
      lat REAL,
      lng REAL,
      isOnline INTEGER DEFAULT 0,
      photo TEXT,
      rating REAL,
      reviews INTEGER,
      experience INTEGER,
      distance TEXT,
      phone TEXT
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS jobs (
      id TEXT PRIMARY KEY,
      clientId TEXT,
      technicianId TEXT,
      serviceType TEXT,
      status TEXT,
      lat REAL,
      lng REAL
    )
  `);
});

module.exports = db;
