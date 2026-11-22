import { useContext, useEffect, useState } from "react";
import axios from "axios";
import { toast } from "react-toastify";
import { ShopContext } from "../context/ShopContext";
import Title from "./Title";
import ProductItems from "./ProductItems";

const RelatedProduct = ({ product }) => {
  const { backendUrl } = useContext(ShopContext);
  const [recommendations, setRecommendations] = useState([]);

  useEffect(() => {
    if (!product?._id) {
      setRecommendations([]);
      return undefined;
    }

    let active = true;
    const loadRecommendations = async () => {
      try {
        const response = await axios.get(
          `${backendUrl}/api/product/recommendations/${product._id}`
        );
        if (!response.data.success) {
          throw new Error(response.data.message || "Could not load recommendations.");
        }
        if (active) setRecommendations(response.data.products);
      } catch (error) {
        if (active) {
          setRecommendations([]);
          toast.error(
            error.response?.data?.message || "Could not load similar products."
          );
        }
      }
    };

    loadRecommendations();
    return () => {
      active = false;
    };
  }, [backendUrl, product?._id]);

  if (recommendations.length === 0) return null;

  return (
    <div className="my-24">
      <div className="text-center text-3xl py-2">
        <Title text1={"Similar"} text2={"PRODUCTS"} />
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 gap-y-6">
        {recommendations.map((item) => (
          <ProductItems
            key={item._id}
            id={item._id}
            image={item.image}
            name={item.name}
            price={item.price}
          />
        ))}
      </div>
    </div>
  );
};

export default RelatedProduct;
