import productModel from "../models/productModel.js";
import {
  getRecommendedProducts,
  searchProducts,
} from "../utils/productSimilarity.js";
import {
  getBestSellerProducts,
  getCatalogChatAnswer,
  getCommonChatAnswer,
  isBestSellerRequest,
} from "../utils/chatResponses.js";

const toPublicProduct = (product) => ({
  _id: String(product._id),
  name: product.name,
  type: product.type || product.category || "",
  brand: product.brand || product.subCategory || "",
  price: product.price,
  stock: Number(product.stock) || 0,
  image: Array.isArray(product.image) ? product.image.slice(0, 1) : [],
});

export const sendChatMessage = async (req, res) => {
  const message =
    typeof req.body?.message === "string" ? req.body.message.trim() : "";
  if (!message) {
    return res.status(400).json({
      success: false,
      message: "Please enter a message.",
    });
  }
  if (message.length > 500) {
    return res.status(400).json({
      success: false,
      message: "Messages must be 500 characters or fewer.",
    });
  }

  const isBestSeller = isBestSellerRequest(message);
  const commonAnswer = isBestSeller ? null : getCommonChatAnswer(message);
  if (commonAnswer) {
    return res.json({
      success: true,
      answer: commonAnswer,
      products: [],
    });
  }

  let catalog;
  try {
    catalog = await productModel.find({}).lean();
  } catch (error) {
    console.error("Could not load products for chat:", error.message);
    return res.status(500).json({
      success: false,
      message: "The product catalog is temporarily unavailable.",
    });
  }

  const searchResults = isBestSeller
    ? []
    : searchProducts(catalog, message, 5);
  const isRecommendationRequest =
    /\b(recommend|recommendation|suggest|similar|like)\b/i.test(message);
  let matchedProducts = isBestSeller
    ? getBestSellerProducts(catalog, 5)
    : searchResults;

  if (!isBestSeller && isRecommendationRequest && searchResults.length > 0) {
    const similarProducts = getRecommendedProducts(catalog, searchResults[0], 5);
    const seenIds = new Set();
    matchedProducts = [...similarProducts, ...searchResults]
      .filter((product) => {
        const id = String(product._id);
        if (seenIds.has(id)) return false;
        seenIds.add(id);
        return true;
      })
      .slice(0, 5);
  }

  return res.json({
    success: true,
    answer: getCatalogChatAnswer(message, matchedProducts),
    products: matchedProducts.map(toPublicProduct),
  });
};
