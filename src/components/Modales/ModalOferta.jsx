import { useState, useEffect } from 'react';
import { formatearPrecio } from '../../data/contratoDatos';
import { obtenerPortadaAviso } from '../../data/imagenesDatos';
import './Modales.css';

export default function ModalOferta({
  abierto,
  onClose,
  modo = 'oferta',
  aviso,
  ofertaRecibida = null,
  onConfirmar
}) {
  const precioPedido = Number(
    aviso?.precio ?? ofertaRecibida?.precioPedido ?? 0
  );
  const montoMinimo = Number(
    aviso?.montoMinimo ?? ofertaRecibida?.montoMinimo ?? 0
  );
  const montoRecibido = Number(ofertaRecibida?.monto ?? 0);
  const montoContraofertaActual = Number(
    ofertaRecibida?.montoContraoferta ?? precioPedido
  );

  const esContraoferta = modo === 'contraoferta';
  const esPropuestaComprador = modo === 'propuesta-comprador';

  const sugerencias = [
    Math.round(precioPedido * 0.8),
    Math.round(precioPedido * 0.85),
    Math.round(precioPedido * 0.9)
  ];

  const calcularMontoInicial = () => {
    if (esContraoferta) {
      return String(Math.round((montoRecibido + precioPedido) / 2));
    }
    if (esPropuestaComprador) {
      return String(
        Math.round((montoRecibido + montoContraofertaActual) / 2)
      );
    }
    return String(sugerencias[1] || 0);
  };

  const calcularMensajeInicial = (montoBase) => {
    if (esContraoferta) {
      return `Cerramos en ${formatearPrecio(montoBase)} y coordinamos en el campus.`;
    }
    if (esPropuestaComprador) {
      return '¿Podemos cerrar en este monto y coordinar la entrega en el campus?';
    }
    return 'Hola, ¿lo podrías entregar en el campus esta semana?';
  };

  const [monto, setMonto] = useState(() => calcularMontoInicial());
  const [mensaje, setMensaje] = useState(() =>
    calcularMensajeInicial(Number(calcularMontoInicial()))
  );
  const [errorMonto, setErrorMonto] = useState('');

  useEffect(() => {
    if (abierto) {
      const nuevoMonto = calcularMontoInicial();
      setErrorMonto('');
      setMonto(nuevoMonto);
      setMensaje(calcularMensajeInicial(Number(nuevoMonto)));
    }
  }, [
    abierto,
    esContraoferta,
    esPropuestaComprador,
    precioPedido,
    montoRecibido,
    montoContraofertaActual
  ]);

  if (!abierto) return null;

  const validarYEnviar = (e) => {
    e.preventDefault();
    const valorNum = Number(monto);

    if (!valorNum || valorNum <= 0) {
      setErrorMonto('Ingresa un monto válido mayor a S/ 0.');
      return;
    }

    if (!esContraoferta && montoMinimo > 0 && valorNum < montoMinimo) {
      setErrorMonto(
        `El vendedor no acepta ofertas por debajo de ${formatearPrecio(montoMinimo)}.`
      );
      return;
    }

    if (precioPedido > 0 && valorNum > precioPedido) {
      setErrorMonto(
        `El monto no puede superar el precio pedido (${formatearPrecio(precioPedido)}).`
      );
      return;
    }

    setErrorMonto('');
    if (onConfirmar) {
      onConfirmar({
        monto: valorNum,
        mensaje: mensaje.trim()
      });
    }
  };

  const portada = obtenerPortadaAviso(aviso);
  const rangoEscala = Math.max(precioPedido - montoMinimo, 1);
  const porcentajeEscala = Math.min(
    100,
    Math.max(
      8,
      Math.round(((Number(monto || 0) - montoMinimo) / rangoEscala) * 100)
    )
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">
            {esContraoferta
              ? 'Enviar contraoferta'
              : esPropuestaComprador
              ? 'Enviar nueva propuesta'
              : 'Enviar una oferta'}
          </h3>
          <button type="button" className="modal-close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        <div className="modal-item-preview">
          {!esContraoferta && (
            <div className="modal-preview-thumb striped-placeholder">
              {portada && (
                <img
                  src={portada}
                  alt={aviso?.titulo || 'Aviso'}
                  className="media-img-cover"
                />
              )}
            </div>
          )}
          <div>
            {esContraoferta && ofertaRecibida ? (
              <>
                <span className="label-upper">
                  Oferta recibida de{' '}
                  {ofertaRecibida.compradorNombre || 'Comprador'}
                </span>
                <div className="price-text">
                  {formatearPrecio(montoRecibido)}{' '}
                  <span className="text-aux">
                    sobre {formatearPrecio(precioPedido)} pedidos
                  </span>
                </div>
                {ofertaRecibida.mensaje && (
                  <div className="text-aux">«{ofertaRecibida.mensaje}»</div>
                )}
              </>
            ) : (
              <>
                <strong>
                  {aviso?.titulo ||
                    ofertaRecibida?.avisoTitulo ||
                    'Aviso seleccionado'}
                </strong>
                <div className="text-aux">
                  Precio pedido{' '}
                  <strong>{formatearPrecio(precioPedido)}</strong>
                  {montoMinimo > 0 && (
                    <>
                      {' '}
                      · mínimo aceptado{' '}
                      <strong>{formatearPrecio(montoMinimo)}</strong>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        <form onSubmit={validarYEnviar}>
          <div className="form-group">
            <label className="label-upper">
              {esContraoferta ? 'Tu contraoferta (S/) *' : 'Tu oferta (S/) *'}
            </label>
            <input
              type="number"
              step="0.50"
              className={`form-input ${errorMonto ? 'input-error' : ''}`}
              value={monto}
              onChange={(e) => {
                setMonto(e.target.value);
                if (errorMonto) setErrorMonto('');
              }}
            />
            {errorMonto ? (
              <span className="field-error">{errorMonto}</span>
            ) : (
              <span className="field-hint">
                {esContraoferta
                  ? `Punto medio sugerido entre su oferta (${formatearPrecio(
                      montoRecibido
                    )}) y tu precio pedido (${formatearPrecio(precioPedido)}).`
                  : montoMinimo > 0
                  ? `El vendedor acepta ofertas desde ${formatearPrecio(
                      montoMinimo
                    )}.`
                  : `Ingresa tu propuesta sobre ${formatearPrecio(precioPedido)}.`}
              </span>
            )}
          </div>

          {!esContraoferta && precioPedido > 0 && (
            <div className="form-group">
              <span className="label-upper">Sugerencias rápidas</span>
              <div className="cue-chips">
                {sugerencias.map((sug, i) => {
                  const pct = [20, 15, 10][i];
                  return (
                    <button
                      key={`${sug}-${pct}`}
                      type="button"
                      className={`chip chip-selectable ${
                        Number(monto) === sug ? 'active' : ''
                      }`}
                      onClick={() => {
                        setMonto(String(sug));
                        setErrorMonto('');
                      }}
                    >
                      S/ {sug} (−{pct} %)
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {esContraoferta && (
            <div className="modal-scale-box">
              <div className="modal-scale-labels">
                <span>mín. {formatearPrecio(montoMinimo)}</span>
                <span>oferta {formatearPrecio(montoRecibido)}</span>
                <span className="modal-scale-highlight">
                  tú {formatearPrecio(Number(monto || 0))}
                </span>
                <span>pedido {formatearPrecio(precioPedido)}</span>
              </div>
              <div className="modal-scale-track">
                <div
                  className="modal-scale-fill"
                  style={{ width: `${porcentajeEscala}%` }}
                />
              </div>
            </div>
          )}

          <div className="form-group">
            <label className="label-upper">
              {esContraoferta
                ? 'Mensaje para el comprador (Opcional)'
                : 'Mensaje para el vendedor (Opcional)'}
            </label>
            <textarea
              rows={2}
              maxLength={200}
              className="form-textarea"
              value={mensaje}
              onChange={(e) => setMensaje(e.target.value)}
            />
            {!esContraoferta && (
              <span className="field-hint">
                Máximo 200 caracteres ({mensaje.length}/200). Solo puedes tener
                1 oferta activa por aviso.
              </span>
            )}
          </div>

          {esContraoferta && (
            <div className="modal-soft-callout">
              El comprador tendrá 7 días para aceptar tu contraoferta, enviar
              otra propuesta o rechazarla.
            </div>
          )}

          <div className="modal-footer">
            <button type="button" className="btn btn-tertiary" onClick={onClose}>
              Cancelar
            </button>
            <button type="submit" className="btn btn-primary">
              {esContraoferta
                ? 'Enviar contraoferta'
                : esPropuestaComprador
                ? 'Enviar propuesta'
                : 'Enviar oferta'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}