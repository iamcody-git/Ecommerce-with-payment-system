import userModel from "../models/userModel.js";
import productModel from "../models/productModel.js";

// Add item to cart
export const addToCart = async (req, res) => {
  try {

    const userId = req.userId;
    const { itemId } = req.body;

    const product = await productModel.findById(itemId).select("name stock");
    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found.",
      });
    }

    const userData = await userModel.findById(userId);

    if (!userData) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    let cartData = userData.cartData || {};

    if ((Number(cartData[itemId]) || 0) >= (Number(product.stock) || 0)) {
      return res.status(409).json({
        success: false,
        message: `${product.name} is out of stock or the available quantity is already in your cart.`,
      });
    }

    cartData[itemId] = (Number(cartData[itemId]) || 0) + 1;

    await userModel.findByIdAndUpdate(userId, { cartData });

    res.json({
      success: true,
      message: "Item added to cart",
      cartData,
    });

  } catch (error) {

    console.error("Add to cart error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// Update cart quantity
export const updateCart = async (req, res) => {
  try {

    const userId = req.userId;
    const { itemId, quantity } = req.body;

    if (!Number.isSafeInteger(Number(quantity))) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be a whole number.",
      });
    }

    if (Number(quantity) >= 1) {
      const product = await productModel.findById(itemId).select("name stock");
      if (!product) {
        return res.status(404).json({
          success: false,
          message: "Product not found.",
        });
      }
      if (Number(quantity) > (Number(product.stock) || 0)) {
        return res.status(409).json({
          success: false,
          message: `Only ${Number(product.stock) || 0} unit(s) of ${product.name} are available.`,
        });
      }
    }

    const userData = await userModel.findById(userId);

    if (!userData) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    let cartData = userData.cartData || {};

    if (quantity < 1) {
      delete cartData[itemId];
    } else {
      cartData[itemId] = Number(quantity);
    }

    await userModel.findByIdAndUpdate(userId, { cartData });

    res.json({
      success: true,
      message: "Cart updated",
      cartData,
    });

  } catch (error) {

    console.error("Update cart error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// Remove item from cart
export const removeFromCart = async (req, res) => {
  try {

    const userId = req.userId;
    const { itemId } = req.body;

    const userData = await userModel.findById(userId);

    if (!userData) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    let cartData = userData.cartData || {};

    delete cartData[itemId];

    await userModel.findByIdAndUpdate(userId, { cartData });

    res.json({
      success: true,
      message: "Item removed",
      cartData,
    });

  } catch (error) {

    console.error("Remove from cart error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};


// Get user cart
export const getUserCart = async (req, res) => {
  try {

    const userId = req.userId;

    const userData = await userModel.findById(userId);

    if (!userData) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const cartData = userData.cartData || {};

    res.json({
      success: true,
      cartData,
    });

  } catch (error) {

    console.error("Get cart error:", error);

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Replace full cart (used after guest → login merge)
export const syncCart = async (req, res) => {
  try {
    const userId = req.userId;
    const { cartData } = req.body;

    if (!cartData || typeof cartData !== "object" || Array.isArray(cartData)) {
      return res.status(400).json({
        success: false,
        message: "cartData must be an object",
      });
    }

    const userData = await userModel.findById(userId);
    if (!userData) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    await userModel.findByIdAndUpdate(userId, { cartData });

    res.json({ success: true, cartData });
  } catch (error) {
    console.error("Sync cart error:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};