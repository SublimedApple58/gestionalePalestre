import { cache } from "react";
import { db } from "@gestionale/db";

import { countMedicalCertificatesToReview } from "@/lib/services/document-service";

/**
 * Certificati (ri)caricati dagli iscritti e non ancora controllati: è il
 * numero del badge in sidebar e del riquadro in Dashboard. `cache` lo calcola
 * una volta sola per richiesta anche se lo chiedono sia il layout sia la pagina.
 */
export const getCertReviewCount = cache(() => countMedicalCertificatesToReview(db));
