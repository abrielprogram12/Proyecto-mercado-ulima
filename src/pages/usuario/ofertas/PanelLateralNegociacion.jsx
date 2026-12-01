import { Link } from 'react-router-dom';
import { formatearPrecio } from '../../../data/contratoDatos';

export default function PanelLateralNegociacion({
  oferta,
  esVendedor,
  portadaAviso,
  contraparteUsuario,
  contraparteNombre,
  inicialesContraparte,
  primeraOfertaMonto,
  ultimaCompradorMonto,
  contraofertaVigente
}) {
  const carreraContraparte =
    contraparteUsuario?.carrera ||
    (esVendedor ? oferta.compradorCarrera : '') ||
    '';
  const reputacionContraparte =
    contraparteUsuario?.reputacion ??
    (esVendedor ? oferta.compradorReputacion : oferta.vendedorReputacion) ??
    null;

  return (
    <div className="of-thread-side">
      <div className="card-surface of-side-card">
        <span className="label-upper of-side-label">Aviso en negociación</span>
        <div className="striped-placeholder of-side-aviso-banner">
          {portadaAviso ? (
            <img
              src={portadaAviso}
              alt={oferta.avisoTitulo}
              className="media-img-cover"
            />
          ) : (
            <span>Sin fotografía</span>
          )}
        </div>
        <strong className="of-side-aviso-title">{oferta.avisoTitulo}</strong>
        <div className="price-text of-side-aviso-price">
          {formatearPrecio(oferta.precioPedido)}
        </div>
        <span className="text-aux">
          Mínimo aceptado {formatearPrecio(oferta.montoMinimo)} · Publicado
        </span>
      </div>

      <div className="card-surface of-side-card">
        <span className="label-upper of-side-label">
          {esVendedor ? 'Comprador interesado' : 'Vendedor del aviso'}
        </span>
        <div className="of-counterpart-row">
          <div className="of-counterpart-avatar">
            {contraparteUsuario?.fotoPerfil ? (
              <img
                src={contraparteUsuario.fotoPerfil}
                alt={contraparteNombre}
                className="media-img-cover"
              />
            ) : (
              inicialesContraparte
            )}
          </div>
          <div>
            <strong className="of-counterpart-name">{contraparteNombre}</strong>
            <span className="text-aux">
              {[
                carreraContraparte,
                reputacionContraparte !== null
                  ? `${reputacionContraparte} ★`
                  : null,
                contraparteUsuario
                  ? `${contraparteUsuario.acuerdosCerrados ?? 0} acuerdos`
                  : null
              ]
                .filter(Boolean)
                .join(' · ')}
            </span>
          </div>
        </div>
        <Link
          to={`/vendedor/${esVendedor ? oferta.compradorId : oferta.vendedorId}`}
          className="of-counterpart-link"
        >
          Ver perfil público
        </Link>
      </div>

      <div className="card-surface of-side-card">
        <span className="label-upper of-side-label--lg">Resumen de montos</span>

        <div className="of-summary-row">
          <span className="text-aux">Precio pedido</span>
          <strong className="price-text">
            {formatearPrecio(oferta.precioPedido)}
          </strong>
        </div>
        <div className="of-summary-row">
          <span className="text-aux">Primera oferta</span>
          <strong className="price-text">
            {formatearPrecio(primeraOfertaMonto)}
          </strong>
        </div>
        <div className="of-summary-row of-summary-row--divider">
          <span className="text-aux">Última del comprador</span>
          <strong className="price-text">
            {formatearPrecio(ultimaCompradorMonto)}
          </strong>
        </div>
        {contraofertaVigente && (
          <div className="of-summary-row--highlight">
            <span className="text-aux">
              {esVendedor
                ? 'Tu contraoferta vigente'
                : 'Contraoferta del vendedor'}
            </span>
            <strong className="of-summary-counter-value">
              {formatearPrecio(contraofertaVigente)}
            </strong>
          </div>
        )}
      </div>
    </div>
  );
}
