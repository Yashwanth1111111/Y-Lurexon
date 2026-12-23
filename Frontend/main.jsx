import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  Heart,
  ShoppingBag,
  Search,
  UserRound,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  X,
  Minus,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import "./style.css";
const demo = import.meta.env.VITE_DEMO === "true";
const money = (n) => "₹" + n.toLocaleString("en-IN");
const session = () => sessionStorage.getItem("token");
const empty = { selections: [], orders: [] };
async function api(path, method = "GET", data) {
  const res = await fetch(path.startsWith("/") ? path : "/api/store/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(session() ? { Authorization: "Bearer " + session() } : {}),
    },
    body: JSON.stringify(data),
  });
  const body = await res.text();
  let result;
  try {
    result = body ? JSON.parse(body) : null;
  } catch {
    throw Error("Store unavailable. Please retry.");
  }
  if (!res.ok) {
    if (res.status === 401) sessionStorage.removeItem("token");
    throw Error(
      result?.message || "Please sign in again or check availability.",
    );
  }
  return result;
}
function App() {
  const [all, setAll] = useState([]),
    [profile, setProfile] = useState(empty),
    [route, setRoute] = useState(location.hash.slice(1) || "home"),
    [query, Q] = useState(""),
    [cat, C] = useState("All"),
    [limit, L] = useState(""),
    [sort, S] = useState("Featured"),
    [page, P] = useState(0),
    [filter, F] = useState(false),
    [err, E] = useState(""),
    [busy, B] = useState(false),
    [orders, O] = useState([]),
    [brand, D] = useState("");
  const admin = profile.role === "ADMIN",
    guest = demo || !session();
  function go(path) {
    location.hash = path;
  }
  function local() {
    return JSON.parse(localStorage.getItem("guest") || "null") || empty;
  }
  function persist(p) {
    localStorage.setItem("guest", JSON.stringify(p));
    setProfile(p);
  }
  async function run(fn) {
    if (busy) return;
    B(true);
    E("");
    try {
      await fn();
    } catch (e) {
      E(e.message);
      if (!demo && !session()) setProfile(local());
    } finally {
      B(false);
    }
  }
  async function refresh() {
    setAll(await api(demo ? "/watches.json" : "products"));
    setProfile(!demo && session() ? await api("me") : local());
  }
  useEffect(() => {
    run(refresh);
    function changed() {
      setRoute(location.hash.slice(1) || "home");
      P(0);
      window.scrollTo(0, 0);
      E("");
    }
    window.addEventListener("hashchange", changed);
    return () => window.removeEventListener("hashchange", changed);
  }, []);
  useEffect(() => {
    if (route === "admin" && admin)
      api("admin/orders")
        .then(O)
        .catch((e) => E(e.message));
  }, [route, admin]);
  const [view, id] = route.split("/"),
    w = all.find((x) => x.id === +id);
  const selection = (x) =>
    profile.selections.find((s) => s.product === x.id) || {
      product: x.id,
      quantity: 0,
      saved: false,
    };
  const quantity = (x) => selection(x).quantity;
  const cart = all.filter(quantity),
    total = cart.reduce((a, x) => a + x.price * quantity(x), 0);
  const stock = (x) => x.stock ?? 8;
  async function update(x, patch) {
    const s = { ...selection(x), ...patch };
    if (guest)
      persist({
        ...profile,
        selections: [
          ...profile.selections.filter((a) => a.product !== x.id),
          s,
        ],
      });
    else {
      await api("me/" + x.id, "PUT", s);
      setProfile(await api("me"));
    }
  }
  function save(x) {
    return (
      <button
        className="heart"
        disabled={busy}
        aria-label={selection(x).saved ? "Unsave" : "Save"}
        onClick={() => run(() => update(x, { saved: !selection(x).saved }))}
      >
        <Heart fill={selection(x).saved ? "currentColor" : "none"} />
      </button>
    );
  }
  function add(x) {
    return (
      <button
        className="primary"
        disabled={busy || quantity(x) >= Math.min(stock(x), 20)}
        onClick={() =>
          run(async () => {
            await update(x, { quantity: quantity(x) + 1 });
            go("bag");
          })
        }
      >
        {!stock(x)
          ? "Sold out"
          : quantity(x) >= Math.min(stock(x), 20)
            ? "Bag limit reached"
            : "Add to bag"}{" "}
        <ShoppingBag />
      </button>
    );
  }
  function reset() {
    Q("");
    L("");
    C("All");
    D("");
    S("Featured");
    P(0);
  }
  const categories = ["All", ...new Set(all.map((x) => x.category))];
  let matches =
    view === "saved"
      ? all.filter((x) => selection(x).saved)
      : all.filter(
          (x) =>
            (cat === "All" || x.category === cat) &&
            (!brand || x.brand === brand) &&
            (!limit || x.price <= +limit) &&
            [x.brand, x.name, x.reference, x.movement]
              .join(" ")
              .toLowerCase()
              .includes(query.trim().toLowerCase()),
        );
  if (sort === "Price ↑") matches.sort((a, b) => a.price - b.price);
  if (sort === "Price ↓") matches.sort((a, b) => b.price - a.price);
  if (sort === "Oldest history") matches.sort((a, b) => a.year - b.year);
  const pg = Math.min(page, Math.max(0, Math.ceil(matches.length / 12) - 1));
  const link = (
    <a className="primary" href="#collection" onClick={reset}>
      Explore collection <ArrowRight />
    </a>
  );
  const listing = (
    <>
      <div className="row">
        <h2>
          {view === "saved"
            ? "Wishlist"
            : view === "home"
              ? "The collection"
              : "All watches"}{" "}
          <sup>{matches.length}</sup>
        </h2>
        {view !== "saved" && (
          <button className="outline" onClick={() => F(!filter)}>
            <SlidersHorizontal /> Filters
          </button>
        )}
      </div>
      {view !== "saved" && (
        <>
          <div className="row tools">
            <div className="cats">
              {categories.map((c) => (
                <button
                  key={c}
                  className={cat === c ? "on" : ""}
                  onClick={() => {
                    C(c);
                    P(0);
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
            <select
              aria-label="Sort"
              value={sort}
              onChange={(e) => {
                S(e.target.value);
                P(0);
              }}
            >
              {["Featured", "Price ↑", "Price ↓", "Oldest history"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </div>
          {(filter || query || brand || limit) && (
            <div className="filters">
              <input
                autoFocus
                placeholder="Search watches"
                value={query}
                onChange={(e) => {
                  Q(e.target.value);
                  P(0);
                }}
              />
              <select
                aria-label="Brand"
                value={brand}
                onChange={(e) => {
                  D(e.target.value);
                  P(0);
                }}
              >
                <option value="">All brands</option>
                {[...new Set(all.map((x) => x.brand))].map((b) => (
                  <option key={b}>{b}</option>
                ))}
              </select>
              <input
                type="number"
                min="0"
                placeholder="Max price ₹"
                value={limit}
                onChange={(e) => {
                  L(e.target.value);
                  P(0);
                }}
              />
              <button onClick={reset}>Reset</button>
            </div>
          )}
        </>
      )}
      <div className="grid">
        {matches.slice(pg * 12, pg * 12 + 12).map((x) => (
          <article key={x.id}>
            {save(x)}
            <a href={"#watch/" + x.id}>
              <div className="plate">
                <img src={x.image} alt={x.name} />
              </div>
              <small>{x.brand}</small>
              <h3>{x.name}</h3>
              {money(x.price)}
            </a>
          </article>
        ))}
      </div>
      {!matches.length && (
        <p>
          {busy
            ? "Loading…"
            : view === "saved"
              ? "Tap a heart to save a watch."
              : "No matches. Try another filter."}
        </p>
      )}
      {matches.length > 12 && (
        <div className="pages">
          <button
            disabled={!pg}
            onClick={() => {
              P(pg - 1);
              document.querySelector("main").scrollIntoView();
            }}
          >
            <ChevronLeft />
          </button>
          {pg + 1} / {Math.ceil(matches.length / 12)}
          <button
            disabled={12 * (pg + 1) >= matches.length}
            onClick={() => {
              P(pg + 1);
              document.querySelector("main").scrollIntoView();
            }}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  );
  function history(list) {
    return list.length ? (
      list.map((o) => (
        <details key={o.id}>
          <summary>
            Order #{o.id} · {o.status} · {money(o.total)}
          </summary>
          <p>{new Date(o.placed).toLocaleString()}</p>
          {JSON.parse(o.items).map((i) => (
            <p key={i.id}>
              {i.quantity} × {i.brand} {i.name} — {money(i.price * i.quantity)}
            </p>
          ))}
          {view === "admin" && o.status !== "Delivered" && (
            <button
              className="outline"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await api("admin/orders/" + o.id, "PUT");
                  O(await api("admin/orders"));
                  await refresh();
                })
              }
            >
              Mark {o.status === "Placed" ? "shipped" : "delivered"}
            </button>
          )}
        </details>
      ))
    ) : (
      <p>No orders yet.</p>
    );
  }
  async function checkout() {
    const items = cart.map((x) => ({ ...x, quantity: quantity(x) }));
    if (guest)
      persist({
        ...profile,
        selections: profile.selections.map((s) => ({ ...s, quantity: 0 })),
        orders: [
          {
            id: Date.now(),
            placed: new Date(),
            items: JSON.stringify(items),
            total,
            status: "Demo placed",
          },
          ...profile.orders,
        ],
      });
    else {
      await api(
        "orders",
        "POST",
        Object.fromEntries(items.map((i) => [i.id, i.quantity])),
      );
      await refresh();
    }
    go("orders");
  }
  function form(e) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    run(async () => {
      if (view === "edit") {
        await api(
          "admin/products" + (w ? "/" + w.id : ""),
          w ? "PUT" : "POST",
          data,
        );
        await refresh();
        go("admin");
        return;
      }
      if (view === "register") await api("/api/v1/auth/register", "POST", data);
      const result = await api("/api/v1/auth/login", "POST", data);
      sessionStorage.setItem("token", result.token);
      await refresh();
      go("account");
    });
  }
  const account = (
    <>
      <h2>{profile.name || "Your collection"}</h2>
      {guest ? (
        <>
          {demo ? (
            <p>Guest demo · Saved watches and orders stay in this browser.</p>
          ) : (
            <p>
              <a href="#login">Sign in</a> · <a href="#register">Register</a>{" "}
              for a separate account bag and order history.
            </p>
          )}
        </>
      ) : (
        <>
          <p>{profile.email}</p>
          <button
            onClick={() => {
              sessionStorage.clear();
              setProfile(local());
              go("home");
            }}
          >
            Sign out
          </button>
        </>
      )}
      {admin && (
        <a className="primary" href="#admin">
          Manage store
        </a>
      )}
      <h3>Order history</h3>
      {history(profile.orders)}
    </>
  );
  return (
    <>
      <header>
        <a className="logo" href="#home" onClick={reset}>
          Y-LUREXON
        </a>
        <nav>
          <a href="#home" onClick={reset}>
            Home
          </a>
          <a href="#collection" onClick={reset}>
            Collection
          </a>
          <a href="#heritage">Watch history</a>
        </nav>
        <div className="icons">
          <button
            aria-label="Search"
            onClick={() => {
              F(true);
              go("collection");
            }}
          >
            <Search />
          </button>
          <a aria-label="Wishlist" href="#saved">
            <Heart />
          </a>
          <a aria-label="Account" href="#account">
            <UserRound />
          </a>
          <a aria-label="Bag" href="#bag">
            <ShoppingBag />
            {cart.length > 0 && (
              <b>{cart.reduce((a, x) => a + quantity(x), 0)}</b>
            )}
          </a>
        </div>
      </header>
      {view === "home" && (
        <section>
          <small>CURATED TIMEPIECES</small>
          <h1>
            Discover Timeless <i>Elegance</i>
          </h1>
          <p>Explore our collection of premium watches designed for every occasion.</p>
          {link}
        </section>
      )}
      <main>
        {err && (
          <div role="alert">
            {err}{" "}
            <button onClick={() => E("")}>
              <X />
            </button>
          </div>
        )}
        {["home", "collection", "saved"].includes(view) ? (
          listing
        ) : view === "heritage" ? (
          <>
            <h2>Watch history</h2>
            {[...all]
              .sort((a, b) => a.year - b.year)
              .map((x) => (
                <a className="line" key={x.id} href={"#watch/" + x.id}>
                  <img src={x.image} />
                  <div>
                    <small>
                      {x.year} · {x.brand}
                    </small>
                    <h3>{x.name}</h3>
                    <p>{x.history}</p>
                  </div>
                </a>
              ))}
          </>
        ) : view === "watch" && w ? (
          <div className="detail">
            <div className="plate">
              <img src={w.image} />
            </div>
            <div>
              <a href="#collection">← Collection</a>
              <br />
              <br />
              <small>
                {w.brand} · {w.reference}
              </small>
              <h2>{w.name}</h2>
              <h3>{money(w.price)}</h3>
              <p>
                {w.category} · {w.movement} · {w.size} · {w.water}
              </p>
              {add(w)} {save(w)}
              <h3>History · {w.year}</h3>
              <p>{w.history}</p>
              {w.source && (
                <a target="_blank" rel="noreferrer" href={w.source}>
                  Model reference ↗
                </a>
              )}
            </div>
          </div>
        ) : ["bag", "checkout"].includes(view) ? (
          <>
            <h2>{view === "bag" ? "Shopping bag" : "Demo checkout"}</h2>
            {!cart.length ? (
              <>
                <p>Your bag is empty.</p>
                {link}
              </>
            ) : (
              <>
                {cart.map((x) => (
                  <div className="line" key={x.id}>
                    <img src={x.image} />
                    <div>
                      <small>{x.brand}</small>
                      <h3>{x.name}</h3>
                      {money(x.price * quantity(x))}
                    </div>
                    {view === "bag" ? (
                      <div className="icons">
                        <button
                          disabled={busy}
                          aria-label="Decrease"
                          onClick={() =>
                            run(() => update(x, { quantity: quantity(x) - 1 }))
                          }
                        >
                          <Minus />
                        </button>
                        {quantity(x)}
                        <button
                          aria-label="Increase"
                          disabled={
                            busy || quantity(x) >= Math.min(stock(x), 20)
                          }
                          onClick={() =>
                            run(() => update(x, { quantity: quantity(x) + 1 }))
                          }
                        >
                          <Plus />
                        </button>
                        <button
                          aria-label="Remove"
                          disabled={busy}
                          onClick={() => run(() => update(x, { quantity: 0 }))}
                        >
                          <X />
                        </button>
                      </div>
                    ) : (
                      <span>× {quantity(x)}</span>
                    )}
                  </div>
                ))}
                <h3>Total {money(total)}</h3>
                <p>
                  No payment or delivery.{" "}
                  {guest ? "Guest orders stay in this browser." : ""}
                </p>
                {view === "bag" ? (
                  <>
                    <a className="primary" href="#checkout">
                      Checkout <ArrowRight />
                    </a>{" "}
                    <button
                      disabled={busy}
                      onClick={() =>
                        run(async () => {
                          if (guest)
                            persist({
                              ...profile,
                              selections: profile.selections.map((s) => ({
                                ...s,
                                quantity: 0,
                              })),
                            });
                          else
                            for (const x of cart)
                              await update(x, { quantity: 0 });
                        })
                      }
                    >
                      Clear bag
                    </button>
                  </>
                ) : (
                  <button
                    className="primary"
                    disabled={busy}
                    onClick={() => run(checkout)}
                  >
                    Place demo order
                  </button>
                )}
              </>
            )}
          </>
        ) : ["account", "orders"].includes(view) ? (
          account
        ) : !demo && ["login", "register"].includes(view) ? (
          <form onSubmit={form}>
            <h2>{view === "register" ? "Register" : "Sign in"}</h2>
            {view === "register" && (
              <input required name="name" placeholder="Name" maxLength="100" />
            )}
            <input required name="email" type="email" placeholder="Email" />
            <input
              type="password"
              required
              minLength="8"
              maxLength="72"
              name="password"
              placeholder="Password (8+ characters)"
            />
            <button disabled={busy} className="primary">
              Continue
            </button>
          </form>
        ) : admin && view === "admin" ? (
          <>
            <h2>Manage store</h2>
            {history(orders)}
            <a className="primary" href="#edit">
              New listing
            </a>
            {all.map((x) => (
              <div className="line" key={x.id}>
                <a href={"#edit/" + x.id}>
                  {x.brand} {x.name} · {x.category} · {x.stock} left · Edit
                </a>
                <button
                  onClick={() =>
                    confirm("Remove listing?") &&
                    run(async () => {
                      await api("admin/products/" + x.id, "DELETE");
                      await refresh();
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
          </>
        ) : admin && view === "edit" ? (
          <form onSubmit={form}>
            <h2>Listing</h2>
            {"brand name reference category price stock movement size water image year history source"
              .split(" ")
              .map((k) => (
                <label key={k}>
                  {k}
                  <input
                    name={k}
                    required={!["reference", "source"].includes(k)}
                    type={
                      ["price", "stock", "year"].includes(k) ? "number" : "text"
                    }
                    defaultValue={w?.[k]}
                  />
                </label>
              ))}
            <button className="primary" disabled={busy}>
              Save
            </button>
          </form>
        ) : busy ? (
          "Loading…"
        ) : (
          <>Page unavailable. {link}</>
        )}
      </main>
      <footer>
        <a className="logo" href="#home">
          Y-LUREXON
        </a>
        <a href="#heritage">Watch history</a>
        <a href="#orders">My orders</a>
        <span>Portfolio demo · No real purchases</span>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
