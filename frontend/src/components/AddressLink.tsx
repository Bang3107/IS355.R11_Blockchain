import { explorerAddressUrl } from "../config";
import { shortenAddress } from "../lib/wallet";

/** Địa chỉ ví rút gọn, bấm mở trên Etherscan (mạng local không có explorer → chỉ hiện địa chỉ). */
export default function AddressLink({ address }: { address: string }) {
  const url = explorerAddressUrl(address);
  const code = <code title={address}>{shortenAddress(address, 6)}</code>;
  return url ? (
    <a href={url} target="_blank" rel="noreferrer">
      {code}
    </a>
  ) : (
    code
  );
}
