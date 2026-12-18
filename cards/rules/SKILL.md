# Consent perimeter / alcance de la baja
This synthetic shop rechecks every SMS reminder before handoff. A normal reply pauses only its quote. An accepted or booked quote stops. A recognized stop word, trimmed and uppercased, revokes every quote for the same (shop, destination) pair. A different shop has its own grants in this exercise. Unknown inbound intent goes to review. Never infer renewed permission from a replay. Restart requires a new reviewed batch.
Una baja cancela todos los avisos de esa tienda al mismo destino. Una respuesta normal pausa solo su cotización. No deduzcas un nuevo permiso de un evento repetido.
{"stop":["BAJA","STOP"],"terminal":["booked","accepted"],"scope":["shop","destination"],"channel":"sms"}
