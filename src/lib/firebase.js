import { initializeApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyASi44ldT7d8l2tcGgK8KrhioUdlO0RGqw',
  authDomain: 'ravesplash-dbd9f.firebaseapp.com',
  projectId: 'ravesplash-dbd9f',
  storageBucket: 'ravesplash-dbd9f.firebasestorage.app',
  messagingSenderId: '729801634065',
  appId: '1:729801634065:web:9b208c89957276f4919cb0',
  measurementId: 'G-KFZ635V19H',
};

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

export let analytics = null;
if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        analytics = getAnalytics(app);
      }
    })
    .catch(() => {
      analytics = null;
    });
}
