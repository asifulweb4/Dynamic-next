#!/usr/bin/env node

const { execSync } = require('child_process');

console.log('🔥 Deploying Firestore configurations...');

try {
  console.log('📋 Deploying Firestore rules...');
  execSync('firebase deploy --only firestore:rules', { stdio: 'inherit' });
  
  console.log('📊 Deploying Firestore indexes...');
  execSync('firebase deploy --only firestore:indexes', { stdio: 'inherit' });
  
  console.log('✅ Firestore configurations deployed successfully!');
} catch (error) {
  console.error('❌ Failed to deploy Firestore configurations:', error.message);
  process.exit(1);
} 