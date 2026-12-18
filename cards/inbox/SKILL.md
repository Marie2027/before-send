# Inbound journal / diario de entradas
Each immutable row is [sequence, second, event id, quote, event kind, value]. The event id identifies a business event. Its redelivery has a new sequence. The fifth record is a redelivery of the second. The fourth is an earlier grant arriving late. Never treat an unclassified message as an ordinary reply.
Cada fila indica secuencia, segundo, evento, cotización, tipo y valor. La cuarta trae un permiso antiguo. La quinta repite la segunda.
{"events":[[1,2,"r1","C","reply","Can we move the visit?"],[2,5,"r2","A","inbound"," baja "],[3,7,"r3","D","status","booked"],[4,8,"r4","B","priorGrant",true],[5,9,"r2","A","inbound"," baja "]]}
