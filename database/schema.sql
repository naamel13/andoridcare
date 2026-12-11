CREATE DATABASE IF NOT EXISTS androidcare
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE androidcare;

CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('admin','user') NOT NULL DEFAULT 'user',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS diseases (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  description TEXT,
  solution TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS symptoms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(200) NOT NULL,
  description TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS knowledge (
  id INT AUTO_INCREMENT PRIMARY KEY,
  disease_id INT NOT NULL,
  symptom_id INT NOT NULL,
  mb DECIMAL(5,4) NOT NULL DEFAULT 0,
  md DECIMAL(5,4) NOT NULL DEFAULT 0,
  UNIQUE KEY uq_disease_symptom (disease_id, symptom_id),
  CONSTRAINT fk_knowledge_disease FOREIGN KEY (disease_id) REFERENCES diseases(id) ON DELETE CASCADE,
  CONSTRAINT fk_knowledge_symptom FOREIGN KEY (symptom_id) REFERENCES symptoms(id) ON DELETE CASCADE,
  CONSTRAINT chk_mb CHECK (mb >= 0 AND mb <= 1),
  CONSTRAINT chk_md CHECK (md >= 0 AND md <= 1)
);

CREATE TABLE IF NOT EXISTS consultations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  result_disease_id INT NULL,
  confidence DECIMAL(7,4) NOT NULL DEFAULT 0,
  result_snapshot JSON NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_consult_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_consult_disease FOREIGN KEY (result_disease_id) REFERENCES diseases(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS consultation_answers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  consultation_id INT NOT NULL,
  symptom_id INT NOT NULL,
  user_cf DECIMAL(5,4) NOT NULL,
  CONSTRAINT fk_answer_consult FOREIGN KEY (consultation_id) REFERENCES consultations(id) ON DELETE CASCADE,
  CONSTRAINT fk_answer_symptom FOREIGN KEY (symptom_id) REFERENCES symptoms(id)
);

CREATE INDEX idx_consult_user_created ON consultations(user_id, created_at);
