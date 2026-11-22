const stopWords = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "but",
  "by",
  "can",
  "do",
  "does",
  "for",
  "from",
  "how",
  "i",
  "in",
  "is",
  "it",
  "me",
  "my",
  "of",
  "on",
  "or",
  "our",
  "please",
  "should",
  "that",
  "the",
  "this",
  "to",
  "want",
  "what",
  "which",
  "with",
  "you",
  "your",
]);

const tokenize = (value) =>
  String(value || "")
    .toLowerCase()
    .match(/[a-z0-9]+/g) || [];

const productFeatures = (product) => {
  const features = new Map();
  const addTerms = (value, weight, prefix = "") => {
    for (const token of tokenize(value)) {
      if (token.length < 2 || stopWords.has(token)) continue;
      const term = `${prefix}${token}`;
      features.set(term, (features.get(term) || 0) + weight);
    }
  };

  addTerms(product.name, 2);
  addTerms(product.description, 1);
  addTerms(product.type || product.category, 3, "type:");
  addTerms(product.brand || product.subCategory, 2, "brand:");
  return features;
};

const buildVectors = (products) => {
  const features = products.map(productFeatures);
  const documentFrequency = new Map();

  for (const productFeature of features) {
    for (const term of productFeature.keys()) {
      documentFrequency.set(term, (documentFrequency.get(term) || 0) + 1);
    }
  }

  const inverseDocumentFrequency = new Map();
  for (const [term, frequency] of documentFrequency) {
    inverseDocumentFrequency.set(
      term,
      Math.log((products.length + 1) / (frequency + 1)) + 1
    );
  }

  const vectors = features.map((productFeature) => {
    const vector = new Map();
    for (const [term, frequency] of productFeature) {
      vector.set(
        term,
        (1 + Math.log(frequency)) * inverseDocumentFrequency.get(term)
      );
    }
    return vector;
  });

  return { inverseDocumentFrequency, vectors };
};

const createQueryVector = (query, inverseDocumentFrequency) => {
  const queryFeatures = new Map();
  const addFeature = (term, weight) => {
    if (inverseDocumentFrequency.has(term)) {
      queryFeatures.set(term, (queryFeatures.get(term) || 0) + weight);
    }
  };

  for (const token of tokenize(query)) {
    if (token.length < 2 || stopWords.has(token)) continue;
    addFeature(token, 1);
    addFeature(`type:${token}`, 2);
    addFeature(`brand:${token}`, 2);
  }

  const vector = new Map();
  for (const [term, frequency] of queryFeatures) {
    vector.set(
      term,
      (1 + Math.log(frequency)) * inverseDocumentFrequency.get(term)
    );
  }
  return vector;
};

const cosineSimilarity = (first, second) => {
  let dotProduct = 0;
  let firstMagnitude = 0;
  let secondMagnitude = 0;

  for (const value of first.values()) {
    firstMagnitude += value * value;
  }
  for (const value of second.values()) {
    secondMagnitude += value * value;
  }
  for (const [term, value] of first) {
    dotProduct += value * (second.get(term) || 0);
  }

  if (firstMagnitude === 0 || secondMagnitude === 0) return 0;
  return dotProduct / (Math.sqrt(firstMagnitude) * Math.sqrt(secondMagnitude));
};

const validLimit = (limit) =>
  Number.isFinite(limit) && limit > 0 ? Math.floor(limit) : 0;

export const getRecommendedProducts = (products, currentProduct, limit = 5) => {
  const resultLimit = validLimit(limit);
  if (!Array.isArray(products) || !currentProduct || resultLimit === 0) return [];

  const catalog = products.filter(Boolean);
  const currentId = currentProduct._id ? String(currentProduct._id) : null;
  const currentIndex = catalog.findIndex(
    (product) =>
      product === currentProduct ||
      (currentId && String(product._id) === currentId)
  );

  const documents = [...catalog];
  if (currentIndex === -1) documents.push(currentProduct);
  else documents[currentIndex] = currentProduct;

  const { vectors } = buildVectors(documents);
  const targetIndex = currentIndex === -1 ? documents.length - 1 : currentIndex;
  const currentVector = vectors[targetIndex];

  return catalog
    .map((product, index) => ({
      product,
      score: cosineSimilarity(currentVector, vectors[index]),
      index,
    }))
    .filter(
      ({ product, score }) =>
        score > 0 &&
        product !== currentProduct &&
        (!currentId || String(product._id) !== currentId)
    )
    .sort((first, second) => second.score - first.score || first.index - second.index)
    .slice(0, resultLimit)
    .map(({ product }) => product);
};

export const searchProducts = (products, query, limit = 5) => {
  const resultLimit = validLimit(limit);
  if (!Array.isArray(products) || typeof query !== "string" || resultLimit === 0) {
    return [];
  }

  const catalog = products.filter(Boolean);
  if (catalog.length === 0) return [];

  const { inverseDocumentFrequency, vectors } = buildVectors(catalog);
  const queryVector = createQueryVector(query, inverseDocumentFrequency);

  return catalog
    .map((product, index) => ({
      product,
      score: cosineSimilarity(queryVector, vectors[index]),
      index,
    }))
    .filter(({ score }) => score > 0)
    .sort((first, second) => second.score - first.score || first.index - second.index)
    .slice(0, resultLimit)
    .map(({ product }) => product);
};
