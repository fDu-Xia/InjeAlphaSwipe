"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */

/**
 * Broadcast path for Injective Binary Options (live mode only). Imported solely by
 * features/prediction/lib/liveAdapter.ts through a dynamic import(), so the simulated
 * path never loads this module. Mirrors lib/injective-client.ts:566-597.
 */

import {
  assertBinaryOptionsSigner,
  buildCancelBinaryOptionsOrderMsg,
  getBinaryOptionsWalletStrategy,
  isUserRejectionError,
  loadBinaryOptionsModules,
  normalizeBinaryOptionsError,
} from "@/lib/injective-binary-options";

let broadcasterModulePromise: Promise<any> | undefined;

function loadBroadcasterModule() {
  if (!broadcasterModulePromise) {
    broadcasterModulePromise = import("@injectivelabs/wallet-core/broadcaster").catch((error) => {
      broadcasterModulePromise = undefined;
      throw error;
    });
  }
  return broadcasterModulePromise;
}

export async function broadcastBinaryOptionsMsgs(input: {
  injectiveAddress: string;
  msgs: any | any[];
}): Promise<{ txHash: string; raw: any }> {
  const modules = await loadBinaryOptionsModules();
  const { MsgBroadcaster } = await loadBroadcasterModule();
  await assertBinaryOptionsSigner(modules, input.injectiveAddress);
  const walletStrategy = await getBinaryOptionsWalletStrategy(modules);
  const broadcaster = new MsgBroadcaster({
    walletStrategy,
    network: modules.Network.Mainnet,
    endpoints: modules.getNetworkEndpoints(modules.Network.Mainnet),
    evmChainId: modules.EvmChainId.Mainnet,
    simulateTx: true,
    gasBufferCoefficient: 1.1,
  });

  let response: any;
  try {
    response = await broadcaster.broadcast({
      msgs: input.msgs,
      injectiveAddress: input.injectiveAddress,
    });
  } catch (error) {
    if (isUserRejectionError(error)) throw error;
    throw new Error(normalizeBinaryOptionsError(error));
  }

  if (response.code !== 0) {
    throw new Error(normalizeBinaryOptionsError(response.rawLog));
  }

  return { txHash: String(response.txHash), raw: response };
}

export async function cancelBinaryOptionsOrder(input: {
  injectiveAddress: string;
  marketId: string;
  subaccountId?: string;
  orderHash?: string;
  cid?: string;
}): Promise<{ txHash: string }> {
  const msg = await buildCancelBinaryOptionsOrderMsg(input);
  const { txHash } = await broadcastBinaryOptionsMsgs({ injectiveAddress: input.injectiveAddress, msgs: msg });
  return { txHash };
}
