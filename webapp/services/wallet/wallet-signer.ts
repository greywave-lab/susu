/**
 * Signs Stellar transactions with the connected wallet. Screens and services
 * depend on this interface, so tests can pass a fake instead of a real wallet.
 */
export interface WalletSigner {
  /** Signs a base64 transaction envelope and returns the signed envelope. */
  signTransaction(
    xdr: string,
    options: { address: string; networkPassphrase: string },
  ): Promise<string>;
}

/** Signs through @creit.tech/stellar-wallets-kit (whichever wallet the user connected). Client-only. */
export const kitWalletSigner: WalletSigner = {
  async signTransaction(xdr, { address, networkPassphrase }) {
    const { StellarWalletsKit } = await import('@creit.tech/stellar-wallets-kit');
    const { signedTxXdr } = await StellarWalletsKit.signTransaction(xdr, {
      address,
      networkPassphrase,
    });
    return signedTxXdr;
  },
};
