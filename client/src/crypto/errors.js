// Error khusus agar UI bisa menampilkan pesan jelas dan bereaksi pada `code`.
export class CryptoInputError extends Error {
  constructor(message, code = "INVALID_INPUT") {
    super(message);
    this.name = "CryptoInputError";
    this.code = code;
  }
}
