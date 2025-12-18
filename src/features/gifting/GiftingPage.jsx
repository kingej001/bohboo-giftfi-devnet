/* global BigInt */  // Fixes ESLint 'BigInt' is not defined error

import { useState } from 'react';
import { useWallet, useConnection } from '@solana/wallet-adapter-react';
import { PublicKey, Transaction } from '@solana/web3.js';
import {
  getAssociatedTokenAddressSync,
  createAssociatedTokenAccountIdempotentInstruction,
  createTransferCheckedInstruction,
  TOKEN_PROGRAM_ID,
} from '@solana/spl-token';
import styles from './styles/GiftingPage.module.css';
import AmountCard from './components/AmountCard';
import RecipientInput from './components/RecipientInput';

const GiftingPage = ({ amount, onAmountChange }) => {
  const { publicKey, sendTransaction } = useWallet();
  const { connection } = useConnection();
  const [recipient, setRecipient] = useState('');
  const [note, setNote] = useState('Wishing you a magical day!');
  const [sending, setSending] = useState(false);

  // Your Devnet fake BOHBOO mint created on CoinFactory
  const BOHBOO_MINT = new PublicKey('2SovXhjZH6fLkuDG2d8YJc5Ux11Pm5VY6TjVDEsVfP9j');
  const DECIMALS = 6;

  const handleSend = async () => {
    if (!publicKey || !connection) {
      alert('Wallet not connected.');
      return;
    }
    if (!amount || amount <= 0) {
      alert('Please select a valid amount.');
      return;
    }
    if (!recipient) {
      alert('Please enter a recipient address.');
      return;
    }

    let recipientPubkey;
    try {
      recipientPubkey = new PublicKey(recipient);
    } catch {
      alert('Invalid recipient address format.');
      return;
    }

    setSending(true);
    try {
      // Compute Associated Token Accounts (ATAs)
      const fromATA = getAssociatedTokenAddressSync(
        BOHBOO_MINT,
        publicKey,
        false,
        TOKEN_PROGRAM_ID
      );
      const toATA = getAssociatedTokenAddressSync(
        BOHBOO_MINT,
        recipientPubkey,
        false,
        TOKEN_PROGRAM_ID
      );

      // Build transaction
      const transaction = new Transaction();

      // Idempotent ATA creation for recipient and sender (safe if already exists)
      transaction.add(
        createAssociatedTokenAccountIdempotentInstruction(
          publicKey,
          toATA,
          recipientPubkey,
          BOHBOO_MINT
        )
      );
      transaction.add(
        createAssociatedTokenAccountIdempotentInstruction(
          publicKey,
          fromATA,
          publicKey,
          BOHBOO_MINT
        )
      );

      // Transfer amount (checked for mint & decimals)
      const tokenAmount = BigInt(Math.round(amount * 10 ** DECIMALS));

      transaction.add(
        createTransferCheckedInstruction(
          fromATA,
          BOHBOO_MINT,
          toATA,
          publicKey,
          tokenAmount,
          DECIMALS,
          [],
          TOKEN_PROGRAM_ID
        )
      );

      // Get latest blockhash
      const { blockhash, lastValidBlockHeight } = await connection.getLatestBlockhash();
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = publicKey;

      // Send transaction via wallet
      const signature = await sendTransaction(transaction, connection, {
        skipPreflight: false,
        maxRetries: 3,
      });

      // Confirm transaction
      await connection.confirmTransaction({
        signature,
        blockhash,
        lastValidBlockHeight,
      });

      alert(
        `✨ BOHBOO sent successfully to ${recipient.slice(0, 4)}...${recipient.slice(-4)}!\n\n` +
        `Amount: ${amount} BOHBOO\n` +
        `Note: ${note}\n` +
        `Tx: ${signature}\n\n` +
        `View on Solscan Devnet: https://solscan.io/tx/${signature}?cluster=devnet`
      );
    } catch (error) {
      console.error('Send error:', error);
      alert(
        `Send failed: ${error.message || error}\n\n` +
        `Devnet Tips:\n` +
        `- Get free SOL: https://faucet.solana.com\n` +
        `- Approve the transaction in Phantom\n` +
        `- Mint more BOHBOO if your balance is low`
      );
    } finally {
      setSending(false);
    }
  };

  const isValidAddress = (addr) => /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr);

  return (
    <div className={`${styles.formContainer} max-w-md mx-auto space-y-6`}>
      <h2 className="text-2xl font-bold text-center flex items-center justify-center space-x-2">
        <span>🎁</span>
        <span>Send a Magical Gift</span>
      </h2>

      <AmountCard amount={amount} onAmountChange={onAmountChange} />

      <RecipientInput
        recipient={recipient}
        setRecipient={setRecipient}
        isValid={isValidAddress(recipient)}
      />

      <div className="frosted-card rounded-2xl p-4">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Gift Note (Optional)
        </label>
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className={`${styles.noteTextarea} w-full p-3 rounded-xl border border-gray-300 h-20 resize-none`}
          placeholder="Wishing you a magical day!"
        />
      </div>

      <button
        onClick={handleSend}
        disabled={!isValidAddress(recipient) || sending || !amount || amount <= 0}
        className={`${styles.sendButton} w-full bg-bohboo-accent hover:bg-orange-400 text-white py-4 rounded-2xl flex items-center justify-center space-x-2 disabled:opacity-50`}
      >
        <span>✨</span>
        <span>{sending ? 'Sending Magic...' : 'Send Gift Now'}</span>
      </button>

      <p className="text-center text-sm text-gray-500 mt-6">
        Running on <strong>Solana Devnet</strong> — Test mode with fake BOHBOO ✨
      </p>
    </div>
  );
};

export default GiftingPage;