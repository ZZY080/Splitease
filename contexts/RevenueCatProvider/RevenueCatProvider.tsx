// // RevenueCatProvider.tsx
// import React, { createContext, useContext, useEffect, useState } from "react";
// import { Platform } from "react-native";
// import Purchases, { PurchasesPackage, LOG_LEVEL } from "react-native-purchases";

// // 不同平台的 API Key
// const REVENUE_CAT_KEYS: Record<"ios" | "android", string> = {
//   ios: "appl_MtHVbieFPjrHHoTUOMwGXuWdetW",
//   android: "goog_HqwakCfrPghvetjtJxCGSnoDLex",
// };

// type RevenueCatContextType = {
//   packages: PurchasesPackage[];
//   restore: () => Promise<void>;
//   refreshOfferings: () => Promise<void>;
//   purchasePackage: (pkg: PurchasesPackage) => Promise<void>;
// };

// const RevenueCatContext = createContext<RevenueCatContextType | null>(null);

// export const RevenueCatProvider: React.FC<{ children: React.ReactNode }> = ({
//   children,
// }) => {
//   const [packages, setPackages] = useState<PurchasesPackage[]>([]);

//   useEffect(() => {
//     // 初始化 RevenueCat（只执行一次）
//     const init = async () => {
//       const apiKey = REVENUE_CAT_KEYS[Platform.OS as "ios" | "android"];
//       console.log("apikey:", apiKey);
//       Purchases.setLogLevel(LOG_LEVEL.DEBUG);
//       Purchases.configure({ apiKey });
//       Purchases.logIn("123");
//       // await refreshOfferings();
//     };

//     init();
//   }, []);

//   const refreshOfferings = async () => {
//     try {
//       const offerings = await Purchases.getOfferings();
//       console.log("[RevenueCat] offerings:", offerings);

//       setPackages(offerings.current?.availablePackages ?? []);
//     } catch (e) {
//       console.warn("[RevenueCat] Failed to fetch offerings:", e);
//     }
//   };

//   const restore = async () => {
//     try {
//       await Purchases.restorePurchases();
//     } catch (e) {
//       console.warn("[RevenueCat] Failed to restore:", e);
//     }
//   };
//   const purchasePackage = async (pkg: PurchasesPackage) => {
//     try {
//       // 如果是 mock 包，直接模拟购买
//       if (pkg.identifier.startsWith("mock")) {
//         alert("模拟购买成功！");
//         return;
//       }

//       const purchaserInfo = await Purchases.purchasePackage(pkg);
//       console.log("购买成功", purchaserInfo);
//       alert("购买成功！");
//     } catch (e: any) {
//       if (e.userCancelled) {
//         console.log("用户取消购买");
//         return;
//       }
//       console.warn("[RevenueCat] 购买失败", e);
//       alert(`购买失败: ${e.message}`);
//     }
//   };

//   return (
//     <RevenueCatContext.Provider
//       value={{ packages, restore, refreshOfferings, purchasePackage }}
//     >
//       {children}
//     </RevenueCatContext.Provider>
//   );
// };

// // 👇 在组件里调用
// export const useRevenueCat = () => {
//   const ctx = useContext(RevenueCatContext);
//   if (!ctx)
//     throw new Error("useRevenueCat must be used within RevenueCatProvider");
//   return ctx;
// };

import { createContext, useContext, useEffect, useState } from "react";
import { Platform } from "react-native";
import Purchases, {
  CustomerInfo,
  LOG_LEVEL,
  PurchasesPackage,
} from "react-native-purchases";

// Use your RevenueCat API keys
const APIKeys = {
  apple: "appl_MtHVbieFPjrHHoTUOMwGXuWdetW",
  google: "goog_HqwakCfrPghvetjtJxCGSnoDLex",
};

interface RevenueCatProps {
  purchasePackage?: (pack: PurchasesPackage) => Promise<void>;
  restorePermissions?: () => Promise<CustomerInfo>;
  user: UserState;
  packages: PurchasesPackage[];
}

export interface UserState {
  cookies: number;
  items: string[];
  pro: boolean;
}

const RevenueCatContext = createContext<RevenueCatProps | null>(null);

// Provide RevenueCat functions to our app
export const RevenueCatProvider = ({ children }: any) => {
  const [user, setUser] = useState<UserState>({
    cookies: 0,
    items: [],
    pro: false,
  });
  const [packages, setPackages] = useState<PurchasesPackage[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    const init = async () => {
      if (Platform.OS === "android") {
        await Purchases.configure({ apiKey: APIKeys.google, appUserID: "" });
      } else {
        // 你自家账号体系的 userId
        await Purchases.configure({ apiKey: APIKeys.apple, appUserID: "" });
      }
      setIsReady(true);

      // Use more logging during debug if want!
      Purchases.setLogLevel(LOG_LEVEL.DEBUG);

      // Listen for customer updates
      Purchases.addCustomerInfoUpdateListener(async (info) => {
        updateCustomerInformation(info);
      });

      // Load all offerings and the user object with entitlements
      await loadOfferings();
    };
    init();
  }, []);

  // Load all offerings a user can (currently) purchase
  const loadOfferings = async () => {
    const offerings = await Purchases.getOfferings();
    if (offerings.current) {
      setPackages(offerings.current.availablePackages);
    }
  };

  // Update user state based on previous purchases
  const updateCustomerInformation = async (customerInfo: CustomerInfo) => {
    const newUser: UserState = { cookies: user.cookies, items: [], pro: false };

    if (customerInfo?.entitlements.active["Epic Wand"] !== undefined) {
      newUser.items.push(
        customerInfo?.entitlements.active["Epic Wand"].identifier
      );
    }

    if (customerInfo?.entitlements.active["Magic Boots"] !== undefined) {
      newUser.items.push(
        customerInfo?.entitlements.active["Magic Boots"].identifier
      );
    }

    if (customerInfo?.entitlements.active["PRO Features"] !== undefined) {
      newUser.pro = true;
    }

    setUser(newUser);
  };

  // Purchase a package
  const purchasePackage = async (pack: PurchasesPackage) => {
    try {
      await Purchases.purchasePackage(pack);

      // Directly add our consumable product
      if (pack.product.identifier === "rca_299_consume") {
        setUser({ ...user, cookies: (user.cookies += 5) });
      }
    } catch (e: any) {
      if (!e.userCancelled) {
        alert(e);
      }
    }
  };

  // // Restore previous purchases
  const restorePermissions = async () => {
    const customer = await Purchases.restorePurchases();
    return customer;
  };

  const value = {
    restorePermissions,
    user,
    packages,
    purchasePackage,
  };

  // Return empty fragment if provider is not ready (Purchase not yet initialised)
  if (!isReady) return <></>;
  return (
    <RevenueCatContext.Provider value={value}>
      {children}
    </RevenueCatContext.Provider>
  );
};

// Export context for easy usage
export const useRevenueCat = () => {
  return useContext(RevenueCatContext) as RevenueCatProps;
};
