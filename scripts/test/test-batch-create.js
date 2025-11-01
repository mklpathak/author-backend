/**
 * Test script to call batchCreateTopics function
 *
 * This will create all topics from generated-topics.json in Firestore
 */

const https = require('https');
const fs = require('fs');

// Read the generated topics
const topics = JSON.parse(fs.readFileSync('./generated-topics.json', 'utf8'));

console.log('📚 Testing batchCreateTopics function');
console.log(`Found ${topics.length} topics to create\n`);

// Firebase project details
const PROJECT_ID = 'aitutor-67cfa';
const REGION = 'us-central1';
const FUNCTION_NAME = 'batchCreateTopics';

// Get ID token from command line (user must provide)
const idToken = process.argv[2];

if (!idToken) {
  console.log('❌ Error: Firebase ID token required\n');
  console.log('To get an ID token:');
  console.log('1. Go to Firebase Console > Authentication');
  console.log('2. Create a test user if needed');
  console.log('3. Use Firebase Auth to sign in and get the ID token');
  console.log('\nOr run this script with a test token:');
  console.log('node test-batch-create.js <ID_TOKEN>\n');

  console.log('For testing, you can also use Firebase CLI:');
  console.log('firebase functions:shell');
  console.log('Then call: batchCreateTopics({topics: <paste topics here>})\n');
  process.exit(1);
}

// Prepare the request data
const requestData = {
  data: {
    topics: topics,
    subjectId: 'mathematics-sets',
    autoPublish: true  // Auto-publish all topics
  }
};

// Function URL
const functionUrl = `https://${REGION}-${PROJECT_ID}.cloudfunctions.net/${FUNCTION_NAME}`;

console.log(`🚀 Calling function: ${functionUrl}\n`);

// Make the request
const postData = JSON.stringify(requestData);

const options = {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Authorization': `Bearer ${idToken}`,
    'Content-Length': postData.length
  }
};

const req = https.request(functionUrl, options, (res) => {
  let data = '';

  res.on('data', (chunk) => {
    data += chunk;
  });

  res.on('end', () => {
    console.log(`Status: ${res.statusCode}`);
    console.log(`Headers: ${JSON.stringify(res.headers, null, 2)}\n`);

    try {
      const response = JSON.parse(data);

      console.log('Raw Response:');
      console.log(JSON.stringify(response, null, 2));
      console.log('\n');

      if (response.result) {
        const result = response.result;
        console.log('✅ Batch create completed!');
        console.log(`Total topics: ${result.totalTopics}`);
        console.log(`Successful: ${result.successCount}`);
        console.log(`Failed: ${result.failureCount}\n`);

        console.log('Created topics:');
        console.log('='.repeat(50));
        result.topics.forEach((topic, i) => {
          const status = topic.success ? '✅' : '❌';
          console.log(`${status} ${i + 1}. ${topic.title}`);
          if (topic.topicId) {
            console.log(`   ID: ${topic.topicId}`);
          }
          if (topic.error) {
            console.log(`   Error: ${topic.error}`);
          }
        });

        console.log('\n🎉 Topics created successfully in Firestore!');
        console.log('You can now view them in your app or Firebase Console.');
      } else if (response.error) {
        console.log('❌ Error from function:');
        console.log(JSON.stringify(response.error, null, 2));
      } else {
        console.log('Response:', JSON.stringify(response, null, 2));
      }
    } catch (e) {
      console.log('Response:', data);
    }
  });
});

req.on('error', (e) => {
  console.error('❌ Request failed:', e.message);
});

req.write(postData);
req.end();
