# AiTutor Firebase Functions - Deployment Guide

## Prerequisites

- Python 3.11+ installed
- Firebase CLI installed (`npm install -g firebase-tools`)
- Firebase project created
- Firebase project initialized

## Setup Steps

### 1. Install Python 3.11 (if not already installed)

```bash
# macOS
brew install python@3.11

# Verify installation
python3.11 --version
```

### 2. Install Dependencies

```bash
python3.11 -m pip install -r requirements.txt
```

### 3. Firebase Login

```bash
firebase login
```

### 4. Initialize Firebase Project (if not done)

```bash
firebase init
```

Select:
- Functions (Python)
- Firestore
- Authentication

## Testing Locally

### Quick Validation Test

Run the Python validation tests:

```bash
python3.11 test_functions.py
```

This will verify:
- All modules import correctly
- Validation logic works
- Error handling is proper

### Full Integration Testing

**Note**: As of now, Firebase emulators have limited support for Python functions. For full integration testing, you have two options:

#### Option 1: Deploy to a Test Environment

1. Create a test Firebase project
2. Deploy functions:
   ```bash
   firebase use test-project-id
   firebase deploy --only functions
   ```
3. Test using curl or Postman against the deployed functions

#### Option 2: Use TypeScript Version for Local Testing

If you need to test locally with emulators, you can use the TypeScript version:

```bash
# Switch to TypeScript version
cd src/
npm install
npm run build
firebase emulators:start
```

## Deployment

### Deploy All Functions

```bash
firebase deploy --only functions
```

### Deploy Specific Function

```bash
firebase deploy --only functions:create_topic
firebase deploy --only functions:publish_topic
# etc.
```

## Testing Deployed Functions

### Get Your Project Info

```bash
firebase projects:list
```

### Create a Test User

Use Firebase Console or:

```bash
curl -X POST 'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=YOUR_API_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "email": "test@example.com",
    "password": "password123",
    "returnSecureToken": true
  }'
```

Save the `idToken` from the response.

### Test Create Topic

```bash
curl -X POST 'https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/create_topic' \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer YOUR_ID_TOKEN' \
  -d '{
    "data": {
      "title": "Introduction to Python",
      "description": "Learn Python basics",
      "contentBlocks": [
        {"type": "text", "content": "Python is amazing!"}
      ],
      "tags": ["python", "programming"],
      "readTimeMinutes": 5
    }
  }'
```

### Test Publish Topic

```bash
curl -X POST 'https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/publish_topic' \
  -H 'Content-Type: application/json' \
  -H 'Authorization: Bearer YOUR_ID_TOKEN' \
  -d '{
    "data": {
      "topicId": "TOPIC_ID_FROM_PREVIOUS_RESPONSE"
    }
  }'
```

### Test Get Published Topics

```bash
curl -X POST 'https://us-central1-YOUR_PROJECT_ID.cloudfunctions.net/get_published_topics' \
  -H 'Content-Type: application/json' \
  -d '{
    "data": {
      "limit": 10
    }
  }'
```

## Monitoring

### View Logs

```bash
firebase functions:log
```

### View Specific Function Logs

```bash
firebase functions:log --only create_topic
```

### Monitor in Firebase Console

1. Go to Firebase Console
2. Navigate to Functions
3. Click on a function to see:
   - Invocations
   - Errors
   - Execution time
   - Memory usage

## Firestore Security Rules

Don't forget to set up proper Firestore security rules:

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    // Users collection
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth.uid == userId ||
                     get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['ADMIN', 'SUPER_ADMIN'];
    }

    // Topics collection
    match /topics/{topicId} {
      allow read: if resource.data.isPublished == true ||
                    request.auth.uid == resource.data.authorId ||
                    get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['ADMIN', 'SUPER_ADMIN'];
      allow create: if request.auth != null &&
                      get(/databases/$(database)/documents/users/$(request.auth.uid)).data.isSuspended == false;
      allow update, delete: if request.auth.uid == resource.data.authorId ||
                              get(/databases/$(database)/documents/users/$(request.auth.uid)).data.role in ['ADMIN', 'SUPER_ADMIN'];
    }
  }
}
```

## Troubleshooting

### Function Not Found

- Make sure you deployed the function
- Check the function name matches exactly
- Verify you're calling the correct region (default: us-central1)

### Authentication Errors

- Ensure the ID token is valid and not expired
- Check Authorization header format: `Bearer <token>`
- Verify Firebase Auth is enabled in your project

### Permission Denied

- Check Firestore security rules
- Verify user has correct role
- Ensure user is not suspended

### Timeout Errors

- Check function execution time in Firebase Console
- Consider increasing timeout in firebase.json:
  ```json
  {
    "functions": {
      "source": ".",
      "runtime": "python311",
      "timeout": "60s"
    }
  }
  ```

## Cost Optimization

1. **Use pagination**: Always use limits when querying large datasets
2. **Monitor invocations**: Check Firebase Console for unexpected spikes
3. **Optimize cold starts**: Keep functions warm with scheduled pings if needed
4. **Use appropriate memory**: Adjust function memory based on actual usage

## Next Steps

1. Set up CI/CD pipeline for automated deployments
2. Add comprehensive unit tests
3. Set up monitoring and alerting
4. Implement rate limiting for public endpoints
5. Add caching layer for frequently accessed data

## Support

For issues or questions:
- Check Firebase documentation: https://firebase.google.com/docs/functions
- Review error logs: `firebase functions:log`
- Check Firestore rules in Firebase Console
