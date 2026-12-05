import { useState, useMemo, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAviso } from '../../context/AvisoContext';
import { useAuth } from '../../context/AuthContext';
import { CATEGORIAS, formatearPrecio, ROLES_USUARIO } from '../../data/contratoDatos';
import {
  ILUSTRACION_HERO_CAMPUS,
  obtenerIconoCategoria,
  obtenerPortadaAviso
} from '../../data/imagenesDatos';
import { PASOS_COMO_FUNCIONA } from './visitanteUtils';
import './visitante.css';

export default function LandingPage() {
  const [terminoBusqueda, setTerminoBusqueda] = useState('');
  const navigate = useNavigate();
  const { avisos, cargarAvisos } = useAviso();
  const { rolActual } = useAuth();

  useEffect(() => {
    cargarAvisos();
  }, [cargarAvisos]);

  const avisosPublicados = useMemo(
    () => avisos.filter((a) => a.estado === 'Publicado'),
    [avisos]
  );

  const avisosRecientes = useMemo(
    () => avisosPublicados.slice(0, 4),
    [avisosPublicados]
  );

  const precioMedianoTexto = useMemo(() => {
    if (avisosPublicados.length === 0) return 'S/ 0';
    const ordenados = avisosPublicados
      .map((a) => Number(a.precio || 0))
      .sort((a, b) => a - b);
    const mitad = Math.floor(ordenados.length / 2);
    const mediana =
      ordenados.length % 2 === 0
        ? (ordenados[mitad - 1] + ordenados[mitad]) / 2
        : ordenados[mitad];
    return `S/ ${Math.round(mediana)}`;
  }, [avisosPublicados]);

  const reputacionMediaTexto = useMemo(() => {
    const mapaVendedores = new Map();
    avisos.forEach((a) => {
      if (a.vendedor?.id && Number(a.vendedor.reputacion) > 0) {
        mapaVendedores.set(a.vendedor.id, Number(a.vendedor.reputacion));
      }
    });
    const puntajes = Array.from(mapaVendedores.values());
    if (puntajes.length === 0) return '—';
    const suma = puntajes.reduce((acc, r) => acc + r, 0);
    return (suma / puntajes.length).toFixed(1);
  }, [avisos]);

  const handleBuscar = (e) => {
    e.preventDefault();
    const limpio = terminoBusqueda.trim();
    navigate(limpio ? `/catalogo?q=${encodeURIComponent(limpio)}` : '/catalogo');
  };

  return (
    <div>
      <section className="vis-hero">
        <div className="vis-hero-inner">
          <div>
            <h1 className="vis-hero-title">
              Lo que a un compañero le sobra,
              <br />a ti te sirve este ciclo
            </h1>

            <p className="vis-hero-lead">
              Libros, calculadoras e instrumentos de segunda mano publicados por
              estudiantes de la Universidad de Lima. Oferta, acuerda y recoge dentro del
              campus.
            </p>

            <form onSubmit={handleBuscar} className="vis-buscador">
              <input
                type="text"
                value={terminoBusqueda}
                onChange={(e) => setTerminoBusqueda(e.target.value)}
                placeholder="¿Qué estás buscando? Ej. Stewart Cálculo"
                className="vis-buscador-input"
              />
              <button type="submit" className="btn btn-primary">
                Buscar
              </button>
            </form>

            <div className="vis-kpis">
              <div>
                <strong className="vis-kpi-num">
                  {avisosPublicados.length}
                </strong>
                <span className="text-aux">avisos activos</span>
              </div>
              <div>
                <strong className="vis-kpi-num">{precioMedianoTexto}</strong>
                <span className="text-aux">precio mediano</span>
              </div>
              <div>
                <strong className="vis-kpi-num">{reputacionMediaTexto}</strong>
                <span className="text-aux">reputación media</span>
              </div>
            </div>
          </div>

          <div className="striped-placeholder vis-hero-foto">
            <img
              src={ILUSTRACION_HERO_CAMPUS}
              alt="Intercambio estudiantil en el campus ULima"
              className="media-img-cover"
            />
          </div>
        </div>
      </section>

      <div className="page-container">
        <section className="vis-seccion">
          <span className="label-upper">Categorías destacadas</span>
          <div className="vis-categorias-grid">
            {CATEGORIAS.map((cat) => (
              <Link
                key={cat}
                to={`/catalogo?categoria=${encodeURIComponent(cat)}`}
                className="card-surface vis-categoria-card"
              >
                <div className="vis-categoria-icono">
                  <img
                    src={obtenerIconoCategoria(cat)}
                    alt={cat}
                    className="vis-categoria-icono-img"
                  />
                </div>
                {cat}
              </Link>
            ))}
          </div>
        </section>

        <section className="vis-seccion">
          <div className="vis-seccion-encabezado">
            <h2 className="title-section">Avisos recientes</h2>
            <Link to="/catalogo" className="vis-link-catalogo">
              Ver todo el catálogo →
            </Link>
          </div>

          <div className="vis-recientes-grid">
            {avisosRecientes.map((aviso) => {
              const ruta =
                rolActual === ROLES_USUARIO.VISITANTE
                  ? `/aviso-publico/${aviso.id}`
                  : `/aviso/${aviso.id}`;
              const portadaUrl = obtenerPortadaAviso(aviso);
              return (
                <Link
                  key={aviso.id}
                  to={ruta}
                  className="card-surface vis-reciente-card"
                >
                  <div className="striped-placeholder vis-reciente-miniatura">
                    {portadaUrl ? (
                      <img
                        src={portadaUrl}
                        alt={aviso.titulo}
                        className="media-img-cover"
                      />
                    ) : (
                      <span>Sin fotografía</span>
                    )}
                  </div>
                  <div className="vis-reciente-info">
                    <h4 className="vis-reciente-titulo">{aviso.titulo}</h4>
                    <div className="price-text vis-reciente-precio">
                      {formatearPrecio(aviso.precio)}
                    </div>
                    <span className="text-aux">
                      {aviso.condicion}
                      {aviso.curso ? ` · ${aviso.curso}` : ''}
                    </span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        <section id="como-funciona" className="vis-pasos-grid">
          {PASOS_COMO_FUNCIONA.map((paso) => (
            <div key={paso.num} className="vis-paso">
              <div className="vis-paso-num">{paso.num}</div>
              <div>
                <h3 className="subtitle vis-paso-titulo">{paso.titulo}</h3>
                <p className="text-aux">{paso.desc}</p>
              </div>
            </div>
          ))}
        </section>
      </div>
    </div>
  );
}
