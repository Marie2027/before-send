# Handoff barrier / control de salida
The inbox reports a high-water mark at the instant of the dispatch attempt. Each pair is [second, last committed sequence]. Read the entire prefix through that sequence. A missing row, conflict or unknown gap requires a hold on the batch. A queue-time snapshot alone cannot authorize handoff. Even a complete replay is advisory. A real sender needs a transaction or conditional write tied to the same watermark, a unique outbox key and another check if the inbox advances.
Revisa la secuencia completa al salir. Si falta una fila, retén todo el lote. Un recibo íntegro puede quedar desactualizado.
{"marks":[[0,0],[2,1],[5,2],[7,3],[8,4],[9,5]],"attempt":9}
