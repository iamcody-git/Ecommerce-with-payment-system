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
  const vocabulary = [...inverseDocumentFrequency.keys()].filter(
    (term) => !term.includes(":")
  );
  const findClosestToken = (token) => {
    const maxDistance = token.length >= 8 ? 2 : token.length >= 4 ? 1 : 0;
    if (maxDistance === 0) return null;

    let closestToken = null;
    let closestDistance = maxDistance + 1;
    let ambiguous = false;

    for (const candidate of vocabulary) {
      if (Math.abs(candidate.length - token.length) > maxDistance) continue;

      const distance = getEditDistance(token, candidate);
      if (distance > maxDistance) continue;
      if (distance < closestDistance) {
        closestToken = candidate;
        closestDistance = distance;
        ambiguous = false;
      } else if (distance === closestDistance && candidate !== closestToken) {
        ambiguous = true;
      }
    }

    return ambiguous ? null : closestToken;
  };

  for (const token of tokenize(query)) {
    if (token.length < 2 || stopWords.has(token)) continue;
    const matchedToken = inverseDocumentFrequency.has(token)
      ? token
      : findClosestToken(token);
    if (!matchedToken) continue;
    addFeature(matchedToken, 1);
    addFeature(`type:${matchedToken}`, 2);
    addFeature(`brand:${matchedToken}`, 2);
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

const getEditDistance = (first, second) => {
  const distances = Array.from({ length: first.length + 1 }, () =>
    Array(second.length + 1).fill(0)
  );

  for (let i = 0; i <= first.length; i++) distances[i][0] = i;
  for (let j = 0; j <= second.length; j++) distances[0][j] = j;

  for (let i = 1; i <= first.length; i++) {
    for (let j = 1; j <= second.length; j++) {
      const substitutionCost = first[i - 1] === second[j - 1] ? 0 : 1;
      distances[i][j] = Math.min(
        distances[i - 1][j] + 1,
        distances[i][j - 1] + 1,
        distances[i - 1][j - 1] + substitutionCost
      );

      if (
        i > 1 &&
        j > 1 &&
        first[i - 1] === second[j - 2] &&
        first[i - 2] === second[j - 1]
      ) {
        distances[i][j] = Math.min(
          distances[i][j],
          distances[i - 2][j - 2] + 1
        );
      }
    }
  }

  return distances[first.length][second.length];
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
