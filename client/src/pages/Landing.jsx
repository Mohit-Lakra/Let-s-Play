import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { MapPin, Trophy, Users } from 'lucide-react';
import './Landing.css';

const Landing = () => {
  const navigate = useNavigate();

  return (
    <div className="landing-container">
      <nav className="landing-nav">
        <div className="logo">
          <Trophy className="icon" />
          <span>Let's Play</span>
        </div>
        <div className="nav-actions">
          <button className="btn-secondary" onClick={() => navigate('/login')}>Login</button>
          <button className="btn-primary" onClick={() => navigate('/login?mode=signup')}>Sign Up</button>
        </div>
      </nav>

      <main className="hero-section">
        <motion.div 
          className="hero-content"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8 }}
        >
          <h1 className="gradient-text hero-title">Find your next game.</h1>
          <p className="hero-subtitle">
            Find a nearby session, save your spot, and see who’s on your team.
          </p>
          <div className="hero-buttons">
            <button className="btn-primary large" onClick={() => navigate('/login')}>
              Start Playing Now
            </button>
          </div>
        </motion.div>

        <div className="features-grid">
          <motion.div 
            className="feature-card glass-card"
            whileHover={{ y: -10 }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
          >
            <div className="feature-icon-wrapper blue"><Users /></div>
            <h3>Smart Matchmaking</h3>
            <p>Compare nearby players by distance, availability, and verified game history.</p>
          </motion.div>
          
          <motion.div 
            className="feature-card glass-card"
            whileHover={{ y: -10 }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
          >
            <div className="feature-icon-wrapper green"><MapPin /></div>
            <h3>Location Based</h3>
            <p>Find matches instantly in your neighborhood. Choose your area, sport, and search radius.</p>
          </motion.div>
          
          <motion.div 
            className="feature-card glass-card"
            whileHover={{ y: -10 }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.6 }}
          >
            <div className="feature-icon-wrapper purple"><Trophy /></div>
            <h3>Weekly games</h3>
            <p>Schedule your next few games together, with a separate roster and waitlist for each one.</p>
          </motion.div>
        </div>
      </main>
    </div>
  );
};

export default Landing;
