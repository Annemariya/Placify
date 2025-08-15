const express = require('express');
const router = express.Router();
const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./placify.db');

// Middleware to check if user is logged in
function requireLogin(req, res, next) {
  if (req.session.user) {
    next();
  } else {
    res.status(401).json({ error: 'You must be logged in' });
  }
}

// Middleware to check if user is admin
function requireAdmin(req, res, next) {
  if (req.session.user && req.session.user.is_admin) {
    next();
  } else {
    res.status(403).json({ error: 'Admin access required' });
  }
}

// Apply to an opportunity
router.post('/apply', requireLogin, (req, res) => {
  const { opportunityId } = req.body;
  const userId = req.session.user.id;

  db.run(
    `INSERT INTO applications (user_id, opportunity_id) VALUES (?, ?)`,
    [userId, opportunityId],
    function(err) {
      if (err) {
        if (err.message.includes('UNIQUE constraint failed')) {
          return res.status(400).json({ error: 'Already applied to this opportunity' });
        }
        return res.status(500).json({ error: 'Failed to apply' });
      }
      res.json({ success: true, applicationId: this.lastID });
    }
  );
});

// Get applications for a specific opportunity (admin only)
router.get('/opportunity/:opportunityId', requireLogin, requireAdmin, (req, res) => {
  const opportunityId = req.params.opportunityId;

  const query = `
    SELECT 
      u.id as user_id, 
      u.name, 
      u.email, 
      u.reg_number, 
      u.area_of_interest,
      a.applied_at
    FROM applications a
    JOIN users u ON a.user_id = u.id
    WHERE a.opportunity_id = ?
    ORDER BY a.applied_at DESC
  `;

  db.all(query, [opportunityId], (err, applications) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    res.json({ applications });
  });
});

// Check if user has applied to a specific opportunity
router.get('/check/:opportunityId', requireLogin, (req, res) => {
  const opportunityId = req.params.opportunityId;
  const userId = req.session.user.id;

  db.get(
    `SELECT * FROM applications WHERE user_id = ? AND opportunity_id = ?`, 
    [userId, opportunityId], 
    (err, application) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }
      res.json({ applied: !!application });
    }
  );
});

module.exports = router;