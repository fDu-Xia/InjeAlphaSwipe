"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Injective Binary Options client: market data, v1beta1 message builders, and an
 * EIP-712 sign-only path. This file never broadcasts; the broadcast path lives in a
 * separate "-broadcast" module that only the live adapter loads (lazily).
 *
 * Messages are pinned to v1beta1 (`MsgCreateBinaryOptionsMarketOrder`, not `...V2`):
 * v1beta1 `fromJSON` takes chain-scaled strings and applies ×1e18 itself, matching
 * Perp's `MsgCreateDerivativeMarketOrder`. V2 takes human units; see boParams.ts.
 */

import type { PhantomWalletConnection } from "@/lib/injective-client";
import {
  binaryOptionsScaleDecimals,
  toBinaryOptionsLimitOrderParams,
  toBinaryOptionsOrderParams,
  toCancelBinaryOptionsOrderParams,
} from "@/features/prediction/lib/boParams";
import type { BinaryOptionsCancelParams } from "@/features/prediction/lib/boParams";
import type { Quote, Side } from "@/features/prediction/types";

// ---- mirror of lib/injective-client.ts:82-249 (private there; consolidate via additive exports when live mode ships, ADR F2) ----

let injectiveModulesPromise: Promise<any> | undefined;
let phantomWalletStrategyPromise: Promise<any> | undefined;

const USER_REJECTION_PATTERN = /user rejected|user denied|request rejected|cancelled by user/i;

function getErrorText(error: unknown) {
  if (error instanceof Error) return error.message;
  return String(error || "");
}

/** True when Phantom (or the user) declined the signature request. */
export function isUserRejectionError(error: unknown): boolean {
  return USER_REJECTION_PATTERN.test(getErrorText(error));
}

export function normalizeBinaryOptionsError(error: unknown) {
  const message = getErrorText(error);
  if (USER_REJECTION_PATTERN.test(message)) {
    return "Signature rejected. Nothing was placed.";
  }
  if (/selected network is incorrect|chain switch/i.test(message)) {
    return "Switch Phantom to Ethereum Mainnet and try again.";
  }
  if (/account .* not found/i.test(message)) {
    return "Account not activated or insufficient balance. Fund this Injective address before trading.";
  }
  if (/insufficient funds|insufficient balance|spendable balance|insufficient fee/i.test(message)) {
    return "Insufficient balance to cover margin or gas.";
  }
  return message || "Injective rejected the order.";
}

/** Lazy SDK loader. Deliberately omits the wallet-core broadcast entry point. */
export async function loadBinaryOptionsModules() {
  if (!injectiveModulesPromise) {
    injectiveModulesPromise = (async () => {
      const bufferModule = await import("buffer");
      if (!(globalThis as any).Buffer) {
        (globalThis as any).Buffer = bufferModule.Buffer;
      }

      const [
        networksModule,
        indexerModule,
        chainModule,
        sdkModules,
        sdkTx,
        sdkAccounts,
        sdkUtils,
        baseUtils,
        tsTypes,
        walletBase,
        walletCoreStrategy,
        walletEvm,
      ] = await Promise.all([
        import("@injectivelabs/networks"),
        import("@injectivelabs/sdk-ts/client/indexer"),
        import("@injectivelabs/sdk-ts/client/chain"),
        import("@injectivelabs/sdk-ts/core/modules"),
        import("@injectivelabs/sdk-ts/core/tx"),
        import("@injectivelabs/sdk-ts/core/accounts"),
        import("@injectivelabs/sdk-ts/utils"),
        import("@injectivelabs/utils"),
        import("@injectivelabs/ts-types"),
        import("@injectivelabs/wallet-base"),
        import("@injectivelabs/wallet-core/strategy"),
        import("@injectivelabs/wallet-evm"),
      ]);

      return {
        ...networksModule,
        ...indexerModule,
        ...chainModule,
        ...sdkModules,
        ...sdkTx,
        ...sdkAccounts,
        ...sdkUtils,
        ...tsTypes,
        ...walletBase,
        ...walletCoreStrategy,
        ...walletEvm,
        BigNumber: baseUtils.BigNumber,
      };
    })().catch((error) => {
      injectiveModulesPromise = undefined;
      throw error;
    });
  }

  return injectiveModulesPromise;
}

export async function getBinaryOptionsWalletStrategy(modules: any) {
  if (!phantomWalletStrategyPromise) {
    phantomWalletStrategyPromise = (async () => {
      const strategyArgs = {
        chainId: modules.ChainId.Mainnet,
        evmOptions: {
          evmChainId: modules.EvmChainId.Mainnet,
          rpcUrl: "",
        },
        wallet: modules.Wallet.Phantom,
      };
      const phantomStrategy = new modules.EvmWalletStrategy({
        ...strategyArgs,
        wallet: modules.Wallet.Phantom,
      });
      const strategy = new modules.BaseWalletStrategy({
        ...strategyArgs,
        strategies: {
          [modules.Wallet.Phantom]: phantomStrategy,
        },
      });
      await strategy.setWallet(modules.Wallet.Phantom);
      return strategy;
    })().catch((error) => {
      phantomWalletStrategyPromise = undefined;
      throw error;
    });
  }

  return phantomWalletStrategyPromise;
}

function toPhantomWalletConnection(modules: any, ethereumAddress: string): PhantomWalletConnection {
  return {
    ethereumAddress,
    injectiveAddress: modules.getInjectiveAddress(ethereumAddress),
  };
}

async function getAuthorizedPhantomAddresses(modules: any): Promise<string[]> {
  const strategy = await getBinaryOptionsWalletStrategy(modules);
  const provider = await strategy.getEip1193Provider();
  const addresses = await provider.request({ method: "eth_accounts" });
  return Array.isArray(addresses)
    ? addresses.filter((address): address is string => typeof address === "string")
    : [];
}

async function ensurePhantomEthereumMainnet(modules: any) {
  const strategy = await getBinaryOptionsWalletStrategy(modules);
  const currentChainId = Number.parseInt(await strategy.getEthereumChainId(), 16);
  if (currentChainId === modules.EvmChainId.Mainnet) return;

  const concreteStrategy = strategy.getStrategy();
  if (typeof concreteStrategy.addEvmNetwork !== "function") {
    throw new Error("Phantom cannot switch to Ethereum Mainnet. Update the extension and try again.");
  }
  await concreteStrategy.addEvmNetwork(modules.EvmChainId.Mainnet);
}

/** Active Phantom account must match `injectiveAddress`; also switches Phantom to chain 1. */
export async function assertBinaryOptionsSigner(
  modules: any,
  injectiveAddress: string,
): Promise<PhantomWalletConnection> {
  const addresses = await getAuthorizedPhantomAddresses(modules);
  const activeAddress = addresses[0];
  if (!activeAddress) {
    throw new Error("Phantom is disconnected. Connect it again in Settings.");
  }
  const connection = toPhantomWalletConnection(modules, activeAddress);
  if (connection.injectiveAddress.toLowerCase() !== injectiveAddress.toLowerCase()) {
    throw new Error("The active Phantom account changed. Reconnect it before trading.");
  }
  await ensurePhantomEthereumMainnet(modules);
  return connection;
}

// ---- end mirror ----

/** Plain view of an Injective binary-options market (indexer `BinaryOptionsMarket`). */
export type BinaryOptionsMarketInfo = {
  marketId: string;
  ticker: string;
  marketStatus: string;
  quoteDenom: string;
  quoteDecimals: number;
  oracleScaleFactor: number;
  /** Decimals that BO prices/margins are scaled by on chain (oracleScaleFactor); the `scaleDecimals` for boParams. */
  scaleDecimals: number;
  /** Human-unit price tick. */
  minPriceTickSize: number;
  minQuantityTickSize: number;
  minNotional: number;
  expirationTimestamp: number;
  settlementTimestamp: number;
  raw: any;
};

export type BinaryOptionsOrderbook = {
  buys: Array<{ price: number; quantity: number }>;
  sells: Array<{ price: number; quantity: number }>;
};

function getEndpoints(modules: any) {
  return modules.getNetworkEndpoints(modules.Network.Mainnet);
}

function getDerivativesApi(modules: any) {
  return new modules.IndexerGrpcDerivativesApi(getEndpoints(modules).indexer);
}

function toMarketInfo(market: any): BinaryOptionsMarketInfo {
  const quoteDecimals = Number(market?.quoteToken?.decimals ?? market?.quoteDecimals ?? 6);
  const scaleDecimals = binaryOptionsScaleDecimals({
    oracleScaleFactor: market?.oracleScaleFactor,
    quoteDecimals,
  });
  return {
    marketId: String(market?.marketId || ""),
    ticker: String(market?.ticker || "Unknown market"),
    marketStatus: String(market?.marketStatus || ""),
    quoteDenom: String(market?.quoteDenom || ""),
    quoteDecimals,
    oracleScaleFactor: Number(market?.oracleScaleFactor ?? quoteDecimals),
    scaleDecimals,
    minPriceTickSize: Number(market?.minPriceTickSize || 0) / 10 ** scaleDecimals,
    minQuantityTickSize: Number(market?.minQuantityTickSize || 0),
    minNotional: Number(market?.minNotional || 0) / 10 ** scaleDecimals,
    expirationTimestamp: Number(market?.expirationTimestamp || 0),
    settlementTimestamp: Number(market?.settlementTimestamp || 0),
    raw: market,
  };
}

export async function fetchBinaryOptionsMarkets(): Promise<BinaryOptionsMarketInfo[]> {
  const modules = await loadBinaryOptionsModules();
  const response = await getDerivativesApi(modules).fetchBinaryOptionsMarkets({ marketStatus: "active" });
  const markets = Array.isArray(response) ? response : response?.markets || [];
  return markets.map(toMarketInfo);
}

export async function fetchBinaryOptionsMarket(marketId: string): Promise<BinaryOptionsMarketInfo> {
  const modules = await loadBinaryOptionsModules();
  return toMarketInfo(await getDerivativesApi(modules).fetchBinaryOptionsMarket(marketId));
}

/** Human-unit order book (prices 0..1). */
export async function fetchBinaryOptionsOrderbook(
  market: Pick<BinaryOptionsMarketInfo, "marketId" | "scaleDecimals">,
): Promise<BinaryOptionsOrderbook> {
  const modules = await loadBinaryOptionsModules();
  const book = await getDerivativesApi(modules).fetchOrderbookV2(market.marketId);
  const scale = 10 ** market.scaleDecimals;
  const levels = (rows: any) =>
    (Array.isArray(rows) ? rows : [])
      .map((level: any) => ({ price: Number(level?.price) / scale, quantity: Number(level?.quantity) }))
      .filter((level) => level.price > 0 && level.quantity > 0);
  return { buys: levels(book?.buys), sells: levels(book?.sells) };
}

/** Positions for `injectiveAddress`, restricted to binary-options market ids. */
export async function fetchBinaryOptionsPositions(injectiveAddress: string): Promise<any[]> {
  const modules = await loadBinaryOptionsModules();
  const markets = await fetchBinaryOptionsMarkets();
  if (!markets.length) return [];
  const ids = new Set(markets.map((market) => market.marketId));
  const response = await getDerivativesApi(modules).fetchPositionsV2({
    address: injectiveAddress,
    marketIds: [...ids],
  });
  return (response?.positions || []).filter((position: any) => ids.has(String(position?.marketId || "")));
}

export async function fetchBinaryOptionsOrders(params: {
  injectiveAddress: string;
  marketIds?: string[];
}): Promise<any[]> {
  const modules = await loadBinaryOptionsModules();
  const subaccountId = modules.getDefaultSubaccountId(params.injectiveAddress);
  const response = await getDerivativesApi(modules).fetchOrders({
    subaccountId,
    ...(params.marketIds?.length ? { marketIds: params.marketIds } : {}),
  });
  return response?.orders || [];
}

type BuilderAccount = {
  marketId: string;
  injectiveAddress: string;
  /** Defaults to the address's default subaccount. */
  subaccountId?: string;
  cid?: string;
};

export async function buildBinaryOptionsMarketOrderMsg(
  input: BuilderAccount & {
    quote: Pick<Quote, "side" | "worstPrice" | "margin" | "shares">;
    scaleDecimals: number;
  },
) {
  const modules = await loadBinaryOptionsModules();
  return modules.MsgCreateBinaryOptionsMarketOrder.fromJSON(
    toBinaryOptionsOrderParams({
      ...input,
      subaccountId: input.subaccountId || modules.getDefaultSubaccountId(input.injectiveAddress),
    }),
  );
}

export async function buildBinaryOptionsLimitOrderMsg(
  input: BuilderAccount & { side: Side; price: number; shares: number; scaleDecimals: number },
) {
  const modules = await loadBinaryOptionsModules();
  return modules.MsgCreateBinaryOptionsLimitOrder.fromJSON(
    toBinaryOptionsLimitOrderParams({
      ...input,
      subaccountId: input.subaccountId || modules.getDefaultSubaccountId(input.injectiveAddress),
    }),
  );
}

export async function buildCancelBinaryOptionsOrderMsg(
  input: Omit<BinaryOptionsCancelParams, "subaccountId"> & { subaccountId?: string },
) {
  const modules = await loadBinaryOptionsModules();
  return modules.MsgCancelBinaryOptionsOrder.fromJSON(
    toCancelBinaryOptionsOrderParams({
      ...input,
      subaccountId: input.subaccountId || modules.getDefaultSubaccountId(input.injectiveAddress),
    }),
  );
}

export type SignedBinaryOptionsOrder = {
  signature: string;
  typedData: unknown;
  accountNumberUsed: string;
  sequenceUsed: string;
  timeoutHeight: string;
  /** True when the account does not exist on chain and 0/0 was used. */
  accountFallback: boolean;
  connection: PhantomWalletConnection;
};

const TIMEOUT_BLOCKS = 120;

/**
 * Signs `msgs` as an EIP-712 v2 transaction with Phantom (eth_signTypedData_v4).
 * Returns the signature only. Nothing is sent to the chain.
 */
export async function signBinaryOptionsOrder(input: {
  connection: PhantomWalletConnection;
  msgs: any | any[];
}): Promise<SignedBinaryOptionsOrder> {
  const modules = await loadBinaryOptionsModules();
  const connection = await assertBinaryOptionsSigner(modules, input.connection.injectiveAddress);
  const endpoints = getEndpoints(modules);

  let accountNumberUsed = "0";
  let sequenceUsed = "0";
  let accountFallback = true;
  try {
    const account = await new modules.ChainRestAuthApi(endpoints.rest).fetchCosmosAccount(
      connection.injectiveAddress,
    );
    if (account?.account_number !== undefined) {
      accountNumberUsed = String(account.account_number);
      sequenceUsed = String(account.sequence ?? "0");
      accountFallback = false;
    }
  } catch {
    // Unfunded accounts do not exist on chain yet; sign with 0/0 (recorded on the position).
  }

  let timeoutHeight = "0";
  try {
    const block = await new modules.ChainRestTendermintApi(endpoints.rest).fetchLatestBlock();
    const height = Number(block?.header?.height);
    if (Number.isFinite(height) && height > 0) timeoutHeight = String(height + TIMEOUT_BLOCKS);
  } catch {
    timeoutHeight = "0";
  }

  const typedData = modules.getEip712TypedDataV2({
    msgs: input.msgs,
    tx: {
      accountNumber: accountNumberUsed,
      sequence: sequenceUsed,
      timeoutHeight,
      chainId: modules.ChainId.Mainnet,
    },
    evmChainId: modules.EvmChainId.Mainnet,
  });

  const strategy = await getBinaryOptionsWalletStrategy(modules);
  let signature: string;
  try {
    signature = await strategy.signEip712TypedData(JSON.stringify(typedData), connection.ethereumAddress);
  } catch (error) {
    if (isUserRejectionError(error)) throw error;
    throw new Error(normalizeBinaryOptionsError(error));
  }

  return {
    signature: String(signature),
    typedData,
    accountNumberUsed,
    sequenceUsed,
    timeoutHeight,
    accountFallback,
    connection,
  };
}
