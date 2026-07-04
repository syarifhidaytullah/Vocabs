/* ============================================================
   VocabSync — Storage Layer (Firebase Firestore)
   ============================================================ */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { 
  getFirestore, 
  collection, 
  addDoc, 
  updateDoc, 
  deleteDoc, 
  doc, 
  onSnapshot, 
  query, 
  orderBy 
} from "https://www.gstatic.com/firebasejs/10.12.0/firebase-firestore.js";

// --- Firebase Configuration ---
const firebaseConfig = {
  apiKey: "AIzaSyBfbBX4HHc1xxlN1JEkJH6p_QXbEtHIVuk",
  authDomain: "english-vocab-13d0d.firebaseapp.com",
  projectId: "english-vocab-13d0d",
  storageBucket: "english-vocab-13d0d.firebasestorage.app",
  messagingSenderId: "192494876529",
  appId: "1:192494876529:web:477ee1a9b64aeebf4f68d0",
  measurementId: "G-K3R0DMF23B"
};

// --- Initialize Firebase ---
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const wordsCollection = collection(db, "words");

const VocabStorage = (() => {
  let localWordsCache = [];
  const changeListeners = new Set();

  // --- Real-time Firestore Listener ---
  const q = query(wordsCollection, orderBy("createdAt", "desc"));
  
  onSnapshot(q, (snapshot) => {
    localWordsCache = [];
    snapshot.forEach((doc) => {
      const data = doc.data();
      localWordsCache.push({
        id: doc.id,
        word: data.word || "",
        meaning: data.meaning || "",
        type: data.type || "other",
        context: data.context || "",
        createdAt: data.createdAt || Date.now(),
        updatedAt: data.updatedAt || Date.now()
      });
    });
    
    // Notify all UI listeners
    changeListeners.forEach((callback) => callback(localWordsCache));
  }, (error) => {
    console.error("Firestore onSnapshot error:", error);
  });

  // --- Public API ---

  /**
   * Returns all words sorted by creation date (newest first).
   * @returns {Array} Sorted array of word objects
   */
  function getAllWords() {
    return localWordsCache;
  }

  /**
   * Adds a new word to Firestore.
   * @param {Object} data - { word, meaning, type, context }
   */
  async function addWord(data) {
    const newWord = {
      word: data.word.trim(),
      meaning: data.meaning.trim(),
      type: data.type || 'other',
      context: (data.context || '').trim(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    await addDoc(wordsCollection, newWord);
  }

  /**
   * Updates an existing word in Firestore by ID.
   * @param {string} id - Word ID
   * @param {Object} data - Fields to update
   */
  async function updateWord(id, data) {
    const docRef = doc(db, "words", id);
    const updateData = {
      word: data.word.trim(),
      meaning: data.meaning.trim(),
      type: data.type || 'other',
      context: (data.context || '').trim(),
      updatedAt: Date.now(),
    };
    await updateDoc(docRef, updateData);
  }

  /**
   * Deletes a word from Firestore by ID.
   * @param {string} id - Word ID
   */
  async function deleteWord(id) {
    const docRef = doc(db, "words", id);
    await deleteDoc(docRef);
  }

  /**
   * Searches words in local cache by matching query.
   * @param {string} query - Search query
   * @returns {Array} Matching words
   */
  function searchWords(query) {
    if (!query || !query.trim()) return localWordsCache;
    const q = query.trim().toLowerCase();
    return localWordsCache.filter(
      (w) =>
        w.word.toLowerCase().includes(q) ||
        w.meaning.toLowerCase().includes(q) ||
        (w.context && w.context.toLowerCase().includes(q))
    );
  }

  /**
   * Returns total count of words.
   * @returns {number}
   */
  function getWordCount() {
    return localWordsCache.length;
  }

  /**
   * Checks if a word already exists (case-insensitive) in local cache.
   * @param {string} word - The word to check
   * @returns {boolean}
   */
  function wordExists(word) {
    if (!word) return false;
    const q = word.trim().toLowerCase();
    return localWordsCache.some((w) => w.word.toLowerCase() === q);
  }

  /**
   * Registers a callback to be invoked whenever Firestore data updates.
   * @param {Function} callback - Function to call on change
   * @returns {Function} Unsubscribe function
   */
  function onWordsChange(callback) {
    changeListeners.add(callback);
    // Initial call
    callback(localWordsCache);
    return () => {
      changeListeners.delete(callback);
    };
  }

  return {
    getAllWords,
    addWord,
    updateWord,
    deleteWord,
    searchWords,
    getWordCount,
    wordExists,
    onWordsChange,
  };
})();

export { VocabStorage };
