import { formatearPrecio } from '../../../data/contratoDatos';

export default function BarraAccionesHilo({
  oferta,
  esVendedor,
  esComprador,
  ultimoMovimiento,
  ultimaCompradorMonto,
  contraofertaVigente,
  onAceptarVendedor,
  onAceptarContraofertaComprador,
  onAbrirModalPropuesta,
  onRechazar,
  onRetirarComprador,
  onIrAcuerdo
}) {
  if (oferta.estado === 'Aceptada') {
    return (
      <div className="of-thread-actions-bar">
        <span className="text-aux">
          Trato cerrado.
          {oferta.acuerdoId && (
            <>
              {' '}
              Se generó el acuerdo <strong>{oferta.acuerdoId}</strong>.
            </>
          )}
        </span>
        {oferta.acuerdoId && (
          <div className="of-thread-actions-btns">
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={onIrAcuerdo}
            >
              Ir al acuerdo
            </button>
          </div>
        )}
      </div>
    );
  }

  if (oferta.estado === 'Rechazada' || oferta.estado === 'Vencida') {
    return (
      <div className="of-thread-actions-bar">
        <span className="text-aux">
          Esta negociación está cerrada ({oferta.estado.toLowerCase()}).
        </span>
      </div>
    );
  }

  if (esVendedor) {
    return (
      <div className="of-thread-actions-bar">
        <span className="text-aux">
          {oferta.estado === 'Contraofertada' &&
          ultimoMovimiento?.rolAutor === 'vendedor'
            ? `Tu contraoferta de ${formatearPrecio(
                contraofertaVigente
              )} está vigente. También puedes aceptar los ${formatearPrecio(
                ultimaCompradorMonto
              )} del comprador.`
            : `Acciones disponibles como vendedor sobre la propuesta de ${formatearPrecio(
                ultimaCompradorMonto
              )}.`}
        </span>

        <div className="of-thread-actions-btns">
          <button
            type="button"
            className="btn btn-success btn-sm"
            onClick={onAceptarVendedor}
          >
            Aceptar {formatearPrecio(ultimaCompradorMonto)}
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={onAbrirModalPropuesta}
          >
            {oferta.estado === 'Contraofertada'
              ? 'Nueva contraoferta'
              : 'Contraofertar'}
          </button>
          <button
            type="button"
            className="btn btn-outline btn-sm of-btn-danger-text"
            onClick={onRechazar}
          >
            Rechazar
          </button>
        </div>
      </div>
    );
  }

  if (esComprador) {
    if (oferta.estado === 'Enviada') {
      return (
        <div className="of-thread-actions-bar">
          <span className="text-aux">
            Enviaste una oferta de{' '}
            <strong>{formatearPrecio(ultimaCompradorMonto)}</strong>. Esperando
            respuesta del vendedor ({oferta.vendedorNombre}).
          </span>
          <div className="of-thread-actions-btns">
            <button
              type="button"
              className="btn btn-outline btn-sm of-btn-danger-text"
              onClick={onRetirarComprador}
            >
              Retirar oferta
            </button>
          </div>
        </div>
      );
    }

    if (ultimoMovimiento?.rolAutor === 'vendedor' && contraofertaVigente) {
      return (
        <div className="of-thread-actions-bar">
          <span className="text-aux">
            El vendedor propone cerrar en{' '}
            <strong>{formatearPrecio(contraofertaVigente)}</strong>. Puedes
            aceptar su contraoferta o enviar otra propuesta.
          </span>
          <div className="of-thread-actions-btns">
            <button
              type="button"
              className="btn btn-success btn-sm"
              onClick={onAceptarContraofertaComprador}
            >
              Aceptar contraoferta ({formatearPrecio(contraofertaVigente)})
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={onAbrirModalPropuesta}
            >
              Enviar nueva propuesta
            </button>
            <button
              type="button"
              className="btn btn-outline btn-sm of-btn-danger-text"
              onClick={onRechazar}
            >
              Rechazar
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="of-thread-actions-bar">
        <span className="text-aux">
          Enviaste una propuesta de{' '}
          <strong>{formatearPrecio(ultimaCompradorMonto)}</strong>. Esperando
          respuesta de {oferta.vendedorNombre}.
        </span>
      </div>
    );
  }

  return (
    <div className="of-thread-actions-bar">
      <span className="text-aux">
        Solo el comprador y el vendedor de este aviso pueden intervenir en la
        negociación.
      </span>
    </div>
  );
}
