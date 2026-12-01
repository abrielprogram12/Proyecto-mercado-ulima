import { Link } from 'react-router-dom';
import { formatearPrecio } from '../../../data/contratoDatos';
import BadgeEstado from '../../../components/BadgeEstado/BadgeEstado';

export default function PanelCompraAviso({
  aviso,
  vendedor,
  inicialesVendedor,
  esPropioAviso,
  esVendido,
  esPausado,
  ofertaActivaUsuario,
  enFavoritos,
  onAbrirModalOferta,
  onRetirarOfertaActiva,
  onToggleFavorito,
  onAbrirModalReporte
}) {
  return (
    <div className="cat-pila-derecha">
      <div className="card-surface cat-tarjeta-ficha">
        <div className="cat-espacio-abajo">
          <BadgeEstado estado={aviso.estado} />
        </div>

        <h1 className="title-screen cat-espacio-abajo">{aviso.titulo}</h1>

        <div className="price-text cat-precio-grande">
          {formatearPrecio(aviso.precio)}
        </div>

        {esVendido || esPausado ? (
          <div>
            <div className="card-surface cat-aviso-cerrado">
              {esVendido
                ? `Este artículo ya se entregó mediante un acuerdo en el campus${
                    aviso.fechaVenta ? ` el ${aviso.fechaVenta}` : ''
                  }.`
                : 'El vendedor pausó temporalmente este aviso. No admite ofertas por ahora.'}
            </div>

            <button
              type="button"
              className="btn btn-primary cat-btn-bloque"
              disabled
            >
              {esVendido
                ? 'Aviso cerrado — no admite ofertas'
                : 'Aviso pausado temporalmente'}
            </button>

            <Link
              to={`/catalogo?curso=${encodeURIComponent(aviso.curso || '')}`}
              className="btn btn-secondary cat-btn-bloque"
            >
              Ver avisos similares de {aviso.curso || aviso.categoria}
            </Link>
          </div>
        ) : esPropioAviso ? (
          <div>
            <div className="cat-oferta-activa-box">
              <div className="cat-oferta-activa-head">
                <BadgeEstado estado="Tu publicación" variante="info" />
                <span className="text-aux">
                  {aviso.ofertasCount || 0}{' '}
                  {(aviso.ofertasCount || 0) === 1
                    ? 'oferta recibida'
                    : 'ofertas recibidas'}
                </span>
              </div>
              <p className="cat-oferta-activa-nota">
                Eres el vendedor de este artículo. Desde aquí puedes editar sus
                datos, actualizar las fotografías o revisar las ofertas que te
                envíen otros estudiantes.
              </p>
              <div className="cat-oferta-activa-botones">
                <Link
                  to={`/editar-aviso/${aviso.id}`}
                  className="btn btn-outline btn-sm"
                >
                  Editar aviso
                </Link>
                <Link
                  to={`/aviso/${aviso.id}/fotografias`}
                  className="btn btn-outline btn-sm"
                >
                  Fotografías
                </Link>
                <Link to="/ofertas" className="btn btn-primary btn-sm">
                  Ver ofertas recibidas
                </Link>
              </div>
            </div>
          </div>
        ) : (
          <div>
            {aviso.aceptaOfertas && (
              <p className="text-aux cat-nota-minimo">
                Acepta ofertas desde{' '}
                <strong>{formatearPrecio(aviso.montoMinimo)}</strong> · 1 oferta
                activa por comprador
              </p>
            )}

            {ofertaActivaUsuario ? (
              <>
                <div className="cat-oferta-activa-box">
                  <div className="cat-oferta-activa-head">
                    <BadgeEstado
                      estado={
                        ofertaActivaUsuario.estado === 'Contraofertada'
                          ? 'Contraoferta del vendedor'
                          : 'Tu oferta está activa'
                      }
                      variante={
                        ofertaActivaUsuario.estado === 'Contraofertada'
                          ? 'warning'
                          : 'info'
                      }
                    />
                    <span className="text-aux">
                      Enviada el {ofertaActivaUsuario.fecha}
                    </span>
                  </div>

                  <div className="cat-oferta-activa-monto">
                    <strong className="price-text cat-precio-oferta">
                      {formatearPrecio(
                        ofertaActivaUsuario.estado === 'Contraofertada' &&
                          ofertaActivaUsuario.montoContraoferta
                          ? ofertaActivaUsuario.montoContraoferta
                          : ofertaActivaUsuario.monto
                      )}
                    </strong>{' '}
                    <span className="text-aux">
                      {ofertaActivaUsuario.estado === 'Contraofertada'
                        ? `propuesta del vendedor (tú ofertaste ${formatearPrecio(
                            ofertaActivaUsuario.monto
                          )})`
                        : '· esperando respuesta del vendedor'}
                    </span>
                  </div>

                  <p className="cat-oferta-activa-nota">
                    {ofertaActivaUsuario.estado === 'Contraofertada'
                      ? 'El vendedor te envió una contraoferta. Entra al hilo para aceptarla, proponer otro monto o rechazarla.'
                      : 'Solo puedes tener una oferta activa por aviso. Si deseas cambiar el monto, retira esta oferta antes de que el vendedor responda.'}
                  </p>

                  <div className="cat-oferta-activa-botones">
                    <Link
                      to={`/ofertas/${ofertaActivaUsuario.id}/hilo`}
                      className="btn btn-primary btn-sm"
                    >
                      {ofertaActivaUsuario.estado === 'Contraofertada'
                        ? 'Responder contraoferta'
                        : 'Ver hilo'}
                    </Link>
                    {ofertaActivaUsuario.estado === 'Enviada' && (
                      <button
                        type="button"
                        className="btn btn-outline btn-sm"
                        onClick={onRetirarOfertaActiva}
                      >
                        Retirar oferta
                      </button>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn btn-primary cat-btn-bloque"
                  disabled
                >
                  Ya tienes una oferta activa
                </button>
                <span className="field-hint cat-hint-retirar">
                  {ofertaActivaUsuario.estado === 'Contraofertada'
                    ? 'Responde la contraoferta desde el hilo de negociación.'
                    : 'Retira tu oferta actual si quieres enviar un monto distinto.'}
                </span>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-primary cat-btn-bloque"
                onClick={onAbrirModalOferta}
              >
                Ofertar
              </button>
            )}

            <button
              type="button"
              className="btn btn-secondary cat-btn-favorito"
              onClick={onToggleFavorito}
            >
              {enFavoritos ? '♥ Guardado en favoritos' : '♡ Guardar en favoritos'}
            </button>
          </div>
        )}
      </div>

      <div className="card-surface cat-tarjeta-vendedor">
        <span className="label-upper">Vendedor</span>
        <div className="cat-vendedor-fila">
          <div className="cat-vendedor-izq">
            <div className="cat-avatar">
              {vendedor?.fotoPerfil ? (
                <img
                  src={vendedor.fotoPerfil}
                  alt={vendedor.nombres}
                  className="media-img-cover"
                />
              ) : (
                inicialesVendedor
              )}
            </div>
            <div>
              <strong className="cat-vendedor-nombre">
                {vendedor
                  ? `${vendedor.nombres} ${vendedor.apellidos}`
                  : aviso.vendedorNombre}
              </strong>
              {vendedor && (
                <span className="text-aux">
                  {vendedor.carrera} · {vendedor.reputacion ?? 0} ★ ·{' '}
                  {vendedor.acuerdosCerrados ?? 0} acuerdos
                </span>
              )}
            </div>
          </div>

          <Link to={`/vendedor/${aviso.vendedorId}`} className="cat-link-fuerte">
            Ver perfil →
          </Link>
        </div>
      </div>

      {!esPropioAviso && (
        <div className="card-surface cat-reportar-card">
          <span className="text-aux">¿Algo no cuadra con este aviso?</span>
          <button
            type="button"
            className="btn btn-tertiary btn-sm cat-btn-peligro-texto"
            onClick={onAbrirModalReporte}
          >
            Reportar
          </button>
        </div>
      )}
    </div>
  );
}
