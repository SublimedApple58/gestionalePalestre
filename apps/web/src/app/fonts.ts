import { Open_Sans } from "next/font/google";

/** Font del marchio, condiviso tra il layout e la vista di stampa (piè di pagina). */
export const openSans = Open_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"]
});
