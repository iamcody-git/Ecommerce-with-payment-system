const commonQuestions = [
  {
    pattern: /^(hi|hello|hey|good morning|good afternoon|good evening)[!.?\s]*$/i,
    answer:
      "Hi! I can help you find products or answer questions about delivery, payments, and orders.",
  },
  {
    pattern: /\b(track(?:ing)? (?:my )?order|order status|where is my order)\b/i,
    answer:
      "To check your order status, sign in and open the Orders page. I can't access personal order details in chat.",
  },
  {
    pattern: /\b(delivery|shipping|ship|deliver)\b/i,
    answer:
      "The delivery fee is Rs. 100. Delivery times depend on your location; please contact glammist@gmail.com for an estimate.",
  },
  {
    pattern: /\b(payment|pay|khalti|esewa|e-sewa)\b/i,
    answer:
      "You can pay using Cash on Delivery, Khalti, or eSewa at checkout. The available options are shown when you place your order.",
  },
  {
    pattern: /\b(return|refund|exchange)\b/i,
    answer:
      "I don't have a confirmed return or refund policy to share. Please contact glammist@gmail.com or call (977) 252-333-458 for help.",
  },
  {
    pattern: /\b(contact|phone number|email address|address|location)\b/i,
    answer:
      "You can reach GlamMist at glammist@gmail.com or (977) 252-333-458. The store is in MinBhawan, Kathmandu, Nepal.",
  },
  {
    pattern: /\b(how to order|place an order|how do i (?:order|buy)|checkout)\b/i,
    answer:
      "Add products to your cart, continue to checkout, enter your delivery details, and choose an available payment method.",
  },
];

export const isBestSellerRequest = (message) =>
  /\b(?:best[\s-]?sellers?|best[\s-]?selling|top[\s-]?sellers?)\b/i.test(
    message
  );

export const getBestSellerProducts = (products, limit = 5) =>
  Array.isArray(products)
    ? products.filter((product) => product?.bestseller === true).slice(0, limit)
    : [];

export const getCommonChatAnswer = (message) =>
  commonQuestions.find(({ pattern }) => pattern.test(message))?.answer || null;

export const getCatalogChatAnswer = (message, products) => {
  if (isBestSellerRequest(message)) {
    return products.length > 0
      ? "Here are our best-selling products:"
      : "No products are currently marked as best sellers. Please check back soon.";
  }

  if (products.length > 0) {
    const isRecommendationRequest =
      /\b(recommend|recommendation|suggest|similar|like)\b/i.test(message);
    return isRecommendationRequest
      ? "Here are some products you may like:"
      : "I found these products matching your request:";
  }

  return "I couldn't find a matching product. Try a product name, type, or brand. I can also help with orders, delivery, payments, returns, and store contact details.";
};
