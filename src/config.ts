// Endpoint del form contatti dell'About panel.
// Servizi gratuiti consigliati (zero backend):
//   · Formspree:  https://formspree.io   → crea un form e copia l'URL `/f/<id>`
//   · Web3Forms:  https://web3forms.com  → endpoint https://api.web3forms.com/submit
//                 (in quel caso aggiungi anche un <input type="hidden"
//                  name="access_key" value="…" /> dentro il form)
//
// Lasciato vuoto = il form è in "demo mode": il submit mostra un avviso e
// non invia nulla.
export const CONTACT_FORM_ENDPOINT = '';
