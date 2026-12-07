
import { useCallback, useEffect, useState } from "react";
import {
  Search,
  Plus,
  Edit,
  Trash2,
  Eye,
  EyeOff,
  Utensils,
  X,
  ImagePlus,
} from "lucide-react";

import "./MenuManagement.css";

const initialProducts = [
  {
    id: 1,
    name: "Classic Chicken Burger",
    category: "Burgers",
    price: 150,
    description: "Juicy chicken patty with fresh lettuce and sauce.",
    available: true,
    image: "🍔",
  },
  {
    id: 2,
    name: "Beef Burger",
    category: "Burgers",
    price: 180,
    description: "Grilled beef patty with cheese and vegetables.",
    available: true,
    image: "🍔",
  },
  {
    id: 3,
    name: "Chicken Rice Meal",
    category: "Rice Meals",
    price: 220,
    description: "Fried chicken served with rice and gravy.",
    available: true,
    image: "🍗",
  },
  {
    id: 4,
    name: "Pork Sisig",
    category: "Rice Meals",
    price: 190,
    description: "Sizzling Filipino-style pork sisig.",
    available: false,
    image: "🍛",
  },
  {
    id: 5,
    name: "French Fries",
    category: "Snacks",
    price: 100,
    description: "Crispy golden potato fries.",
    available: true,
    image: "🍟",
  },
  {
    id: 6,
    name: "Iced Tea",
    category: "Drinks",
    price: 50,
    description: "Refreshing house-blended iced tea.",
    available: true,
    image: "🥤",
  },
];

const categories = [
  "All",
  "Burgers",
  "Rice Meals",
  "Snacks",
  "Drinks",
];

const emptyForm = {
  name: "",
  category: "Burgers",
  price: "",
  description: "",
  image: "🍽️",
};

function DemoMenuManagement() {
  const [products, setProducts] = useState(initialProducts);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const filteredProducts = products.filter((product) => {
    const matchesSearch =
      product.name.toLowerCase().includes(search.toLowerCase());

    const matchesCategory =
      category === "All" || product.category === category;

    return matchesSearch && matchesCategory;
  });

  const activeCount = products.filter((p) => p.available).length;

  function openAddModal() {
    setEditingId(null);
    setForm(emptyForm);
    setModalOpen(true);
  }

  function openEditModal(product) {
    setEditingId(product.id);

    setForm({
      name: product.name,
      category: product.category,
      price: String(product.price),
      description: product.description,
      image: product.image,
    });

    setModalOpen(true);
  }

  function handleFormChange(event) {
    const { name, value } = event.target;

    setForm((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function saveProduct(event) {
    event.preventDefault();

    const price = Number(form.price);

    if (!form.name.trim() || !Number.isFinite(price) || price <= 0) {
      alert("Please enter a product name and a valid price.");
      return;
    }

    if (editingId !== null) {
      setProducts((current) =>
        current.map((product) =>
          product.id === editingId
            ? {
                ...product,
                ...form,
                name: form.name.trim(),
                price,
              }
            : product
        )
      );
    } else {
      setProducts((current) => [
        ...current,
        {
          id: Date.now(),
          ...form,
          name: form.name.trim(),
          price,
          available: true,
        },
      ]);
    }

    setModalOpen(false);
    setForm(emptyForm);
    setEditingId(null);
  }

  function toggleAvailability(id) {
    setProducts((current) =>
      current.map((product) =>
        product.id === id
          ? { ...product, available: !product.available }
          : product
      )
    );
  }

  function deleteProduct(id) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this menu item?"
    );

    if (!confirmed) return;

    setProducts((current) =>
      current.filter((product) => product.id !== id)
    );
  }

  return (
    <div className="merchant-menu-page">
      <div className="menu-welcome">
        <div>
          <h2>Menu Management</h2>
          <p>Manage your restaurant's food products and prices.</p>
        </div>

        <button
          className="menu-add-button"
          onClick={openAddModal}
        >
          <Plus size={18} />
          Add New Item
        </button>
      </div>

      <div className="menu-summary-grid">
        <div className="menu-summary-card">
          <div className="menu-summary-icon blue">
            <Utensils size={21} />
          </div>
          <div>
            <span>Total Menu Items</span>
            <h3>{products.length}</h3>
          </div>
        </div>

        <div className="menu-summary-card">
          <div className="menu-summary-icon green">
            <Eye size={21} />
          </div>
          <div>
            <span>Available Items</span>
            <h3>{activeCount}</h3>
          </div>
        </div>

        <div className="menu-summary-card">
          <div className="menu-summary-icon orange">
            <EyeOff size={21} />
          </div>
          <div>
            <span>Unavailable Items</span>
            <h3>{products.length - activeCount}</h3>
          </div>
        </div>
      </div>

      <section className="menu-panel">
        <div className="menu-toolbar">
          <div>
            <h3>Your Food Menu</h3>
            <p>View and manage your restaurant's menu items.</p>
          </div>

          <div className="menu-search">
            <Search size={17} />
            <input
              type="text"
              placeholder="Search menu item..."
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>
        </div>

        <div className="menu-category-filters">
          {categories.map((item) => (
            <button
              key={item}
              className={category === item ? "active" : ""}
              onClick={() => setCategory(item)}
            >
              {item}
            </button>
          ))}
        </div>

        <div className="menu-products-grid">
          {filteredProducts.map((product) => (
            <div className="menu-product-card" key={product.id}>
              <div className="menu-product-image">
                <span>{product.image}</span>

                <span
                  className={`menu-availability ${
                    product.available ? "available" : "unavailable"
                  }`}
                >
                  {product.available ? "Available" : "Unavailable"}
                </span>
              </div>

              <div className="menu-product-details">
                <span className="menu-product-category">
                  {product.category}
                </span>

                <h3>{product.name}</h3>

                <p>{product.description}</p>

                <div className="menu-product-bottom">
                  <strong>₱{product.price.toFixed(2)}</strong>

                  <div className="menu-product-actions">
                    <button
                      title="Edit item"
                      onClick={() => openEditModal(product)}
                    >
                      <Edit size={16} />
                    </button>

                    <button
                      title={product.available ? "Make unavailable" : "Make available"}
                      onClick={() => toggleAvailability(product.id)}
                    >
                      {product.available ? (
                        <EyeOff size={16} />
                      ) : (
                        <Eye size={16} />
                      )}
                    </button>

                    <button
                      className="delete"
                      title="Delete item"
                      onClick={() => deleteProduct(product.id)}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {filteredProducts.length === 0 && (
            <div className="menu-empty">
              No menu items found.
            </div>
          )}
        </div>
      </section>

      {modalOpen && (
        <div
          className="menu-modal-overlay"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="menu-modal"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="menu-modal-header">
              <div>
                <h3>
                  {editingId !== null ? "Edit Menu Item" : "Add New Menu Item"}
                </h3>
                <p>Enter the food product information.</p>
              </div>

              <button onClick={() => setModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={saveProduct}>
              <div className="menu-form-image">
                <ImagePlus size={25} />
                <span>Food image upload will be connected later.</span>
                <strong>{form.image}</strong>
              </div>

              <div className="menu-form-group">
                <label>Food Name *</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleFormChange}
                  placeholder="Enter food name"
                  required
                />
              </div>

              <div className="menu-form-row">
                <div className="menu-form-group">
                  <label>Category *</label>
                  <select
                    name="category"
                    value={form.category}
                    onChange={handleFormChange}
                  >
                    {categories
                      .filter((item) => item !== "All")
                      .map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                  </select>
                </div>

                <div className="menu-form-group">
                  <label>Price (₱) *</label>
                  <input
                    type="number"
                    name="price"
                    min="0.01"
                    step="0.01"
                    value={form.price}
                    onChange={handleFormChange}
                    placeholder="0.00"
                    required
                  />
                </div>
              </div>

              <div className="menu-form-group">
                <label>Description</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={handleFormChange}
                  placeholder="Describe your food item..."
                  rows="3"
                />
              </div>

              <div className="menu-modal-actions">
                <button
                  type="button"
                  className="menu-cancel-button"
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>

                <button
                  type="submit"
                  className="menu-save-button"
                >
                  {editingId !== null ? "Save Changes" : "Add Menu Item"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <p className="menu-demo-notice">
        Demonstration data only. Changes are temporary and reset when
        the page reloads. Permanent menu storage and image uploads
        will be connected later.
      </p>
    </div>
  );
}

function LiveMenuManagement() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [imageFile, setImageFile] = useState(null);
  const [form, setForm] = useState({ name: "", category: "", price: "", description: "", imageObjectKey: "", available: true });

  const refresh = useCallback(async () => {
    try {
      const response = await fetch("/api/merchant/menu", { credentials: "same-origin" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Menu could not be loaded.");
      setProducts(result.products || []);
      setCategories(result.categories || []);
      setError("");
    } catch (cause) {
      setError(cause.message || "Menu could not be loaded.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(refresh, 0);
    return () => window.clearTimeout(timer);
  }, [refresh]);

  function openForm(product = null) {
    setEditing(product?.id || null);
    setImageFile(null);
    setForm(product ? {
      name: product.name,
      category: product.category,
      price: String(product.price),
      description: product.description || "",
      imageObjectKey: product.image_object_key || "",
      available: product.available,
    } : { name: "", category: categories[0]?.name || "", price: "", description: "", imageObjectKey: "", available: true });
    setModalOpen(true);
  }

  async function saveProduct(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      let imageObjectKey = form.imageObjectKey;
      if (imageFile) {
        const imageForm = new FormData();
        imageForm.append("image", imageFile);
        const uploaded = await fetch("/api/merchant/menu/images", { method: "POST", credentials: "same-origin", body: imageForm });
        const imageResult = await uploaded.json();
        if (!uploaded.ok) throw new Error(imageResult.error || "Image upload failed.");
        imageObjectKey = imageResult.imageObjectKey;
      }
      const body = {
        name: form.name,
        category: form.category,
        description: form.description,
        priceMinor: Math.round(Number(form.price) * 100),
        imageObjectKey,
        available: form.available,
      };
      const response = await fetch(editing ? `/api/merchant/menu/products/${editing}` : "/api/merchant/menu/products", {
        method: editing ? "PATCH" : "POST",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Menu item could not be saved.");
      setModalOpen(false);
      await refresh();
    } catch (cause) {
      setError(cause.message || "Menu item could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleAvailability(product) {
    const response = await fetch(`/api/merchant/menu/products/${product.id}`, {
      method: "PATCH", credentials: "same-origin", headers: { "content-type": "application/json" },
      body: JSON.stringify({
        name: product.name, category: product.category, description: product.description || "",
        priceMinor: product.price_minor, imageObjectKey: product.image_object_key || "", available: !product.available,
      }),
    });
    const result = await response.json();
    if (!response.ok) setError(result.error || "Availability could not be updated."); else await refresh();
  }

  async function archiveProduct(product) {
    if (!window.confirm(`Remove ${product.name} from the menu?`)) return;
    const response = await fetch(`/api/merchant/menu/products/${product.id}`, { method: "DELETE", credentials: "same-origin" });
    const result = await response.json();
    if (!response.ok) setError(result.error || "Menu item could not be removed."); else await refresh();
  }

  const visible = products.filter((product) => product.name.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="merchant-menu-page">
      <header className="live-menu-header"><div><h1>Menu Management</h1><p>Manage products and availability for your restaurant.</p></div><button type="button" onClick={() => openForm()}><Plus size={17} /> Add item</button></header>
      {error && <p className="live-menu-error" role="alert">{error}</p>}
      <div className="live-menu-tools"><Search size={18} /><input aria-label="Search menu" placeholder="Search menu items" value={search} onChange={(event) => setSearch(event.target.value)} /></div>
      {loading ? <p>Loading menu…</p> : visible.length === 0 ? <p>No menu items yet. Add the first one.</p> : (
        <div className="live-menu-grid">{visible.map((product) => <article className="live-menu-card" key={product.id}>
          {product.imageUrl ? <img src={product.imageUrl} alt="" /> : <div className="live-menu-placeholder"><Utensils /></div>}
          <div className="live-menu-card-info"><span>{product.category}</span><h3>{product.name}</h3><p>{product.description}</p><strong>₱{product.price.toFixed(2)}</strong><span className={product.available ? "is-available" : "is-unavailable"}>{product.available ? "Available" : "Unavailable"}</span></div>
          <div className="live-menu-actions"><button type="button" onClick={() => openForm(product)} aria-label={`Edit ${product.name}`}><Edit size={16} /></button><button type="button" onClick={() => toggleAvailability(product)} aria-label={`Change availability for ${product.name}`}>{product.available ? <EyeOff size={16} /> : <Eye size={16} />}</button><button type="button" onClick={() => archiveProduct(product)} aria-label={`Remove ${product.name}`}><Trash2 size={16} /></button></div>
        </article>)}</div>
      )}
      {modalOpen && <div className="menu-modal-overlay" onClick={() => setModalOpen(false)}><div className="menu-modal" onClick={(event) => event.stopPropagation()}>
        <div className="menu-modal-header"><div><h3>{editing ? "Edit menu item" : "Add menu item"}</h3><p>Changes are saved to the restaurant menu.</p></div><button type="button" onClick={() => setModalOpen(false)}><X size={20} /></button></div>
        <form onSubmit={saveProduct}>
          <label>Name<input required maxLength={120} value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} /></label>
          <label>Category<input required maxLength={60} list="live-menu-categories" value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} /><datalist id="live-menu-categories">{categories.map((item) => <option key={item.id} value={item.name} />)}</datalist></label>
          <label>Price (₱)<input required type="number" min="0.01" step="0.01" value={form.price} onChange={(event) => setForm({ ...form, price: event.target.value })} /></label>
          <label>Description<textarea maxLength={1000} value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} /></label>
          <label>Food image (JPEG, PNG or WebP, up to 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setImageFile(event.target.files?.[0] || null)} /></label>
          <label className="live-menu-checkbox"><input type="checkbox" checked={form.available} onChange={(event) => setForm({ ...form, available: event.target.checked })} /> Available to order</label>
          <div className="menu-modal-actions"><button type="button" onClick={() => setModalOpen(false)}>Cancel</button><button type="submit" disabled={saving}>{saving ? "Saving…" : "Save item"}</button></div>
        </form>
      </div></div>}
    </div>
  );
}

function MenuManagement() {
  const demo = import.meta.env.DEV && import.meta.env.VITE_FOODHUB_DEMO_MODE !== "false";
  return demo ? <DemoMenuManagement /> : <LiveMenuManagement />;
}

export default MenuManagement;
